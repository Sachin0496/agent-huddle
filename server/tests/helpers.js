import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config/env.js';
import { Agent, Member, Message, Task } from '../src/models/index.js';

export const app = createApp();
export const api = () => request(app);

// Each test file gets its own database so files never see each other's data.
export async function connectTestDb(name) {
  await mongoose.connect(`${config.mongoUrlTest}_${name}`, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.dropDatabase();
  await Promise.all([Member, Agent, Task, Message].map((m) => m.init()));
}

export async function clearDb() {
  await Promise.all([Member, Agent, Task, Message].map((m) => m.deleteMany({})));
}

export async function closeTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

export async function join(name) {
  const res = await api().post('/api/members').send({ name });
  return res.body;
}

export async function makeAgent(member, name, extra = {}) {
  const res = await api().post('/api/agents').set('x-member-id', member.id).send({ name, ...extra });
  if (res.status !== 201) throw new Error(`makeAgent failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

export async function assign(member, agent, title = 'Fix the flaky test', details = '') {
  const res = await api().post('/api/tasks').set('x-member-id', member.id).send({ title, details, agentId: agent.id });
  if (res.status !== 201) throw new Error(`assign failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}
