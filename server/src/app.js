import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import express from 'express';
import morgan from 'morgan';
import { config } from './config/env.js';
import { isDbUp } from './config/db.js';
import { errorHandler, notFound } from './middleware/errors.js';
import agentApiRoutes from './routes/agentApiRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import memberRoutes from './routes/memberRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));
  if (config.env === 'development') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => res.json({ ok: true, db: isDbUp() ? 'up' : 'down' }));
  app.use('/api/members', memberRoutes);
  app.use('/api/agents', agentRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/messages', messageRoutes);
  app.use('/api/agent', agentApiRoutes);
  app.use('/api', notFound);

  // In production the API also serves the built React app from one port.
  if (config.env === 'production' && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
