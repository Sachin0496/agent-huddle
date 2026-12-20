import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Message, Task } from '../src/models/index.js';
import { addUpdate, findTaskOr404 } from '../src/services/taskService.js';
import { api, assign, clearDb, closeTestDb, connectTestDb, join, makeAgent } from './helpers.js';

before(() => connectTestDb('tasks'));
beforeEach(clearDb);
after(closeTestDb);

async function team() {
  const asha = await join('Asha');
  const ben = await join('Ben');
  const benCodex = await makeAgent(ben, 'ben-codex');
  return { asha, ben, benCodex };
}

describe('assigning work to a teammate\'s agent', () => {
  it('creates the task and announces it in the room', async () => {
    const { asha, benCodex } = await team();
    const task = await assign(asha, benCodex, 'Add a login form', 'email + password');
    assert.equal(task.status, 'open');
    assert.equal(task.agent.name, 'ben-codex');
    assert.equal(task.agent.owner.name, 'Ben');
    assert.equal(task.requestedBy.name, 'Asha');

    const messages = await Message.find();
    assert.equal(messages.length, 1);
    assert.equal(messages[0].kind, 'task_assigned');
    assert.equal(String(messages[0].task), task.id);
    assert.match(messages[0].body, /ben-codex \(Ben's agent\)/);
  });

  it('validates the task body', async () => {
    const { asha, benCodex } = await team();
    const res = await api().post('/api/tasks').set('x-member-id', asha.id).send({ title: 'x', agentId: 'abc' });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['agentId', 'title']);
    assert.equal(await Task.countDocuments(), 0);

    const missingAgent = await api()
      .post('/api/tasks')
      .set('x-member-id', asha.id)
      .send({ title: 'Real title', agentId: '0123456789abcdef01234567' });
    assert.equal(missingAgent.status, 404);
    assert.ok(benCodex);
  });
});

describe('updates', () => {
  it('only the agent owner can post an update; it changes status and clears a pending request', async () => {
    const { asha, ben, benCodex } = await team();
    const task = await assign(asha, benCodex);

    const ask = await api().post(`/api/tasks/${task.id}/request-update`).set('x-member-id', asha.id);
    assert.equal(ask.status, 200);
    assert.equal(ask.body.updateRequested, true);
    assert.equal(ask.body.updateRequestedBy.name, 'Asha');

    const byAsha = await api().post(`/api/tasks/${task.id}/updates`).set('x-member-id', asha.id).send({ note: 'hi' });
    assert.equal(byAsha.status, 403);

    const byBen = await api()
      .post(`/api/tasks/${task.id}/updates`)
      .set('x-member-id', ben.id)
      .send({ note: 'Halfway there', status: 'in_progress' });
    assert.equal(byBen.status, 201);
    assert.equal(byBen.body.status, 'in_progress');
    assert.equal(byBen.body.updateRequested, false);
    assert.equal(byBen.body.updates.length, 1);
    assert.equal(byBen.body.updates[0].authorName, 'Ben');

    const stored = await Task.findById(task.id);
    assert.equal(stored.status, 'in_progress');
    assert.equal(stored.updates[0].note, 'Halfway there');

    const kinds = (await Message.find().sort({ createdAt: 1 })).map((m) => m.kind);
    assert.deepEqual(kinds, ['task_assigned', 'update_request', 'task_update']);
  });

  it('does not repeat an update request that is still unanswered', async () => {
    const { asha, benCodex } = await team();
    const task = await assign(asha, benCodex);
    await api().post(`/api/tasks/${task.id}/request-update`).set('x-member-id', asha.id);
    await api().post(`/api/tasks/${task.id}/request-update`).set('x-member-id', asha.id);
    assert.equal(await Message.countDocuments({ kind: 'update_request' }), 1);
  });

  it('keeps one requester and one room event when teammates ask concurrently', async () => {
    const { asha, ben, benCodex } = await team();
    const task = await assign(asha, benCodex);
    const ask = (member) => api().post(`/api/tasks/${task.id}/request-update`).set('x-member-id', member.id);
    const replies = await Promise.all([ask(asha), ask(ben)]);

    const events = await Message.find({ task: task.id, kind: 'update_request' });
    assert.equal(events.length, 1);
    const requester = String(events[0].authorId);
    assert.equal(String((await Task.findById(task.id)).updateRequestedBy), requester);
    for (const res of replies) {
      assert.equal(res.status, 200);
      assert.equal(res.body.updateRequested, true);
      assert.equal(res.body.updateRequestedBy.id, requester);
    }
  });

  it('clears a request made between loading the task and saving the reply', async () => {
    const { asha, ben, benCodex } = await team();
    const task = await assign(asha, benCodex);
    // Hold the snapshot used for the owner check while a teammate asks for an update.
    const snapshot = await findTaskOr404(task.id);
    await api().post(`/api/tasks/${task.id}/request-update`).set('x-member-id', asha.id).expect(200);
    const author = { kind: 'member', id: ben.id, name: ben.name };
    await addUpdate(snapshot, author, { note: 'Shipped', status: 'done' });

    const stored = await Task.findById(task.id);
    assert.equal(stored.status, 'done');
    assert.equal(stored.updateRequested, false);
    assert.equal(stored.updateRequestedBy, undefined);
    assert.equal(stored.updates[0].note, 'Shipped');
    assert.ok(stored.updates[0].createdAt instanceof Date);
  });

  it('refuses an update request on a finished task', async () => {
    const { asha, ben, benCodex } = await team();
    const task = await assign(asha, benCodex);
    await api().post(`/api/tasks/${task.id}/updates`).set('x-member-id', ben.id).send({ note: 'shipped', status: 'done' });
    const res = await api().post(`/api/tasks/${task.id}/request-update`).set('x-member-id', asha.id);
    assert.equal(res.status, 409);
  });

  it('returns the current status and both updates when a note follows a concurrent status change', async () => {
    const { asha, ben, benCodex } = await team();
    const task = await assign(asha, benCodex);
    const snapshot = await findTaskOr404(task.id);
    await api()
      .post(`/api/agent/tasks/${task.id}/updates`)
      .set('x-agent-key', benCodex.apiKey)
      .send({ note: 'Tests running', status: 'in_progress' })
      .expect(201);

    const author = { kind: 'member', id: ben.id, name: ben.name };
    const reply = await addUpdate(snapshot, author, { note: 'Watching the build' });
    assert.equal(reply.status, 'in_progress');
    assert.deepEqual(reply.updates.map((u) => u.note), ['Tests running', 'Watching the build']);
  });

  it('rejects empty notes and unknown statuses', async () => {
    const { asha, ben, benCodex } = await team();
    const task = await assign(asha, benCodex);
    const empty = await api().post(`/api/tasks/${task.id}/updates`).set('x-member-id', ben.id).send({ note: '   ' });
    assert.equal(empty.status, 400);
    const badStatus = await api()
      .post(`/api/tasks/${task.id}/updates`)
      .set('x-member-id', ben.id)
      .send({ note: 'ok', status: 'finished' });
    assert.equal(badStatus.status, 400);
    assert.equal((await Task.findById(task.id)).updates.length, 0);
  });
});

describe('listing and removing tasks', () => {
  it('filters by owner, requester and status', async () => {
    const { asha, ben, benCodex } = await team();
    const ashaClaude = await makeAgent(asha, 'asha-claude');
    await assign(asha, benCodex, 'Task for Ben');
    const t2 = await assign(ben, ashaClaude, 'Task for Asha');
    await api().post(`/api/tasks/${t2.id}/updates`).set('x-member-id', asha.id).send({ note: 'done', status: 'done' });

    const onBensAgents = await api().get(`/api/tasks?owner=${ben.id}`);
    assert.deepEqual(onBensAgents.body.map((t) => t.title), ['Task for Ben']);
    const askedByBen = await api().get(`/api/tasks?requestedBy=${ben.id}`);
    assert.deepEqual(askedByBen.body.map((t) => t.title), ['Task for Asha']);
    const done = await api().get('/api/tasks?status=done');
    assert.deepEqual(done.body.map((t) => t.title), ['Task for Asha']);
    assert.equal((await api().get('/api/tasks?status=nope')).status, 400);
  });

  it('only the requester can remove a task', async () => {
    const { asha, ben, benCodex } = await team();
    const task = await assign(asha, benCodex);
    assert.equal((await api().delete(`/api/tasks/${task.id}`).set('x-member-id', ben.id)).status, 403);
    assert.equal((await api().delete(`/api/tasks/${task.id}`).set('x-member-id', asha.id)).status, 204);
    assert.equal(await Task.countDocuments(), 0);
    assert.equal((await api().get(`/api/tasks/${task.id}`)).status, 404);
  });
});
