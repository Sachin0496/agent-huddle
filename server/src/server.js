import { config } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { createApp } from './app.js';

async function main() {
  try {
    await connectDb(config.mongoUrl);
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${config.mongoUrl}: ${err.message}`);
    console.error('Start MongoDB (see README) or set MONGO_URL in server/.env');
    process.exit(1);
  }

  const server = createApp().listen(config.port, () => {
    console.log(`Agent Huddle API listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDb();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();
