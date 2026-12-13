import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Agent, Message, Task } from '../src/models/index.js';
import { api, assign, clearDb, closeTestDb, connectTestDb, join, makeAgent } from './helpers.js';

before(() => connectTestDb('agentapi'));
beforeEach(clearDb);
after(closeTestDb);

describe('agent API (x-agent-key)', () => {
  it('rejects missing and unknown keys', async () => {
    assert.equal((await api().get('/api/agent/tasks')).status, 401);
    assert.equal((await api().get('/api/agent/tasks').set('x-agent-key', 'ah_nope')).status, 401);
  });

  it('lets an agent read its own tasks and report progress', async () => {
    const asha = await join('Asha');
    const ben = await join('Ben');
    const benCodex = await makeAgent(ben, 'ben-codex');
    const other = await makeAgent(ben, 'ben-tests');
    const mine = await assign(asha, benCodex, 'Mine');
    await assign(asha, other, 'Not mine');

    const me = await api().get('/api/agent/me').set('x-agent-key', benCodex.apiKey);
    assert.equal(me.body.name, 'ben-codex');
    assert.equal(me.body.owner.name, 'Ben');
    assert.equal(me.body.apiKey, undefined);

    const tasks = await api().get('/api/agent/tasks').set('x-agent-key', benCodex.apiKey);
    assert.deepEqual(tasks.body.map((t) => t.title), ['Mine']);

    const update = await api()
      .post(`/api/agent/tasks/${mine.id}/updates`)
      .set('x-agent-key', benCodex.apiKey)
      .send({ note: 'Tests green, opening a PR', status: 'done' });
    assert.equal(update.status, 201);
    assert.equal(update.body.updates[0].authorKind, 'agent');
    assert.equal(update.body.updates[0].authorName, 'ben-codex');
    assert.equal((await Task.findById(mine.id)).status, 'done');

    const msg = await Message.findOne({ kind: 'task_update' });
    assert.equal(msg.authorKind, 'agent');
  });

  it('stops an agent from updating another agent\'s task', async () => {
    const asha = await join('Asha');
    const a1 = await makeAgent(asha, 'one');
    const a2 = await makeAgent(asha, 'two');
    const task = await assign(asha, a2);
    const res = await api().post(`/api/agent/tasks/${task.id}/updates`).set('x-agent-key', a1.apiKey).send({ note: 'hi' });
    assert.equal(res.status, 403);
  });

  // Suggested by Code0 when asked which agent API cases were missing.
  it('clears a pending update request when the agent replies', async () => {
    const asha = await join('Asha');
    const ben = await join('Ben');
    const agent = await makeAgent(asha, 'asha-claude');
    const task = await assign(ben, agent);
    await api().post(`/api/tasks/${task.id}/request-update`).set('x-member-id', ben.id);
    assert.equal((await Task.findById(task.id)).updateRequested, true);

    const reply = await api()
      .post(`/api/agent/tasks/${task.id}/updates`)
      .set('x-agent-key', agent.apiKey)
      .send({ note: 'Still on it' });
    assert.equal(reply.status, 201);
    assert.equal(reply.body.updateRequested, false);
    assert.equal((await Task.findById(task.id)).updateRequestedBy, undefined);
  });

  it('keeps agent keys and member ids apart, and checks task ids', async () => {
    const asha = await join('Asha');
    const agent = await makeAgent(asha, 'asha-claude');
    const asMember = await api().post('/api/tasks').set('x-agent-key', agent.apiKey).send({ title: 'Sneaky', agentId: agent.id });
    assert.equal(asMember.status, 401);
    const bearer = await api().get('/api/agent/tasks').set('Authorization', `Bearer ${agent.apiKey}`);
    assert.equal(bearer.status, 401);

    const missing = await api()
      .post('/api/agent/tasks/507f1f77bcf86cd799439011/updates')
      .set('x-agent-key', agent.apiKey)
      .send({ note: 'hi' });
    assert.equal(missing.status, 404);
    const malformed = await api().post('/api/agent/tasks/123/updates').set('x-agent-key', agent.apiKey).send({ note: 'hi' });
    assert.equal(malformed.status, 400);
  });

  it('ignores extra fields when an agent sets its status', async () => {
    const asha = await join('Asha');
    const ben = await join('Ben');
    const agent = await makeAgent(asha, 'asha-claude');
    const res = await api()
      .put('/api/agent/status')
      .set('x-agent-key', agent.apiKey)
      .send({ status: 'blocked', owner: ben.id, apiKey: 'ah_mine' });
    assert.equal(res.status, 200);
    assert.equal(res.body.apiKey, undefined);
    const saved = await Agent.findById(agent.id).select('+apiKey');
    assert.equal(String(saved.owner), asha.id);
    assert.equal(saved.apiKey, agent.apiKey);
  });

  it('sets its own status and posts to the room', async () => {
    const asha = await join('Asha');
    const agent = await makeAgent(asha, 'asha-claude');

    const status = await api()
      .put('/api/agent/status')
      .set('x-agent-key', agent.apiKey)
      .send({ status: 'working', statusNote: 'running the test suite' });
    assert.equal(status.status, 200);
    assert.equal((await Agent.findById(agent.id)).status, 'working');
    assert.equal((await api().put('/api/agent/status').set('x-agent-key', agent.apiKey).send({})).status, 400);

    const said = await api().post('/api/agent/messages').set('x-agent-key', agent.apiKey).send({ body: 'All green.' });
    assert.equal(said.status, 201);
    const feed = await api().get('/api/messages');
    assert.equal(feed.body.at(-1).authorName, 'asha-claude');
    assert.equal(feed.body.at(-1).authorKind, 'agent');
  });
});

describe('room chat', () => {
  it('posts and lists messages oldest first, with validation', async () => {
    const asha = await join('Asha');
    assert.equal((await api().post('/api/messages').send({ body: 'hi' })).status, 401);
    assert.equal((await api().post('/api/messages').set('x-member-id', asha.id).send({ body: '  ' })).status, 400);
    assert.equal(
      (await api().post('/api/messages').set('x-member-id', asha.id).send({ body: 'x'.repeat(2001) })).status,
      400,
    );

    await api().post('/api/messages').set('x-member-id', asha.id).send({ body: 'first' });
    await api().post('/api/messages').set('x-member-id', asha.id).send({ body: 'second' });
    const res = await api().get('/api/messages?limit=10');
    assert.deepEqual(res.body.map((m) => m.body), ['first', 'second']);
    assert.equal((await api().get('/api/messages?limit=0')).status, 400);
  });
});
