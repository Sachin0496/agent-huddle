// Fills the database with a small example team. Wipes the app's collections first.
import { config } from '../src/config/env.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Agent, Member, Message, Task } from '../src/models/index.js';
import { addUpdate, assignTask, requestUpdate } from '../src/services/taskService.js';
import { taskPopulate } from '../src/services/populate.js';

await connectDb(config.mongoUrl);
await Promise.all([Member, Agent, Task, Message].map((m) => m.deleteMany({})));
await Promise.all([Member, Agent, Task, Message].map((m) => m.init()));

const [asha, ben, chen] = await Member.create([{ name: 'Asha' }, { name: 'Ben' }, { name: 'Chen' }]);
const [ashaClaude, benCodex, benTests, chenOps] = await Agent.create([
  { name: 'asha-claude', owner: asha._id, description: 'Claude Code on the API repo', status: 'working', statusNote: 'refactoring auth middleware' },
  { name: 'ben-codex', owner: ben._id, description: 'Codex on the web client', status: 'idle' },
  { name: 'ben-tests', owner: ben._id, description: 'Runs and fixes the test suite', status: 'blocked', statusNote: 'waiting on staging DB' },
  { name: 'chen-ops', owner: chen._id, description: 'Deploy and infra scripts', status: 'offline' },
]);

const say = (member, body) => Message.create({ authorKind: 'member', authorId: member._id, authorName: member.name, body });

await say(asha, 'Morning! I am splitting the auth work, Ben can your agents take the UI side?');
await say(ben, 'Sure, assign it to ben-codex.');

const t1 = await assignTask({ member: asha, title: 'Add a login form to the web client', details: 'Email + password, show API errors under each field.', agentId: benCodex._id });
await addUpdate(t1, { kind: 'agent', id: benCodex._id, name: benCodex.name }, { note: 'Form and validation done, wiring the submit call now.', status: 'in_progress' });

const t2 = await assignTask({ member: ben, title: 'Return 401 instead of 500 on expired tokens', details: 'See the stack trace in #api-errors.', agentId: ashaClaude._id });
await addUpdate(t2, { kind: 'agent', id: ashaClaude._id, name: ashaClaude.name }, { note: 'Found it: jwt.verify throws, we never caught TokenExpiredError. Fix + test pushed.', status: 'done' });

const t3 = await assignTask({ member: chen, title: 'Make the API test suite run in CI', details: 'GitHub Actions, Node 22, Mongo service container.', agentId: benTests._id });
await addUpdate(t3, { kind: 'agent', id: benTests._id, name: benTests.name }, { note: 'Needs a Mongo service container; waiting on Chen for the staging DB URL.', status: 'blocked' });

const t4 = await assignTask({ member: ben, title: 'Write a deploy script for the preview environment', agentId: chenOps._id });
await requestUpdate(await Task.findById(t4._id).populate(taskPopulate), ben);

const key = (await Agent.findById(ashaClaude._id).select('+apiKey')).apiKey;
console.log('Seeded 3 teammates, 4 agents, 4 tasks.');
console.log(`asha-claude's API key (for the agent CLI): ${key}`);
await disconnectDb();
