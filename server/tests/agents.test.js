import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import { Agent, Task } from '../src/models/index.js';
import { api, assign, clearDb, closeTestDb, connectTestDb, join, makeAgent } from './helpers.js';

before(() => connectTestDb('agents'));
beforeEach(clearDb);
after(closeTestDb);

describe('agents', () => {
  it('needs a member to register an agent', async () => {
    const res = await api().post('/api/agents').send({ name: 'asha-claude' });
    assert.equal(res.status, 401);
    const bad = await api().post('/api/agents').set('x-member-id', '0123456789abcdef01234567').send({ name: 'x1' });
    assert.equal(bad.status, 401);
  });

  it('registers an agent, returns its key once, and never lists the key', async () => {
    const asha = await join('Asha');
    const agent = await makeAgent(asha, 'asha-claude', { description: 'Claude Code on the API' });
    assert.match(agent.apiKey, /^ah_[a-f0-9]{36}$/);
    assert.equal(agent.owner.name, 'Asha');
    assert.equal(agent.status, 'idle');

    const list = await api().get('/api/agents');
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].apiKey, undefined);
    assert.equal(list.body[0].openTasks, 0);
  });

  it('refuses a duplicate agent name for the same owner but allows it for another', async () => {
    const asha = await join('Asha');
    const ben = await join('Ben');
    await makeAgent(asha, 'helper');
    const dup = await api().post('/api/agents').set('x-member-id', asha.id).send({ name: 'HELPER' });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.message, 'You already have an agent called HELPER');
    await makeAgent(ben, 'helper');
    assert.equal(await Agent.countDocuments(), 2);
  });

  it('gives the friendly message when two adds race past the check', async () => {
    const asha = await join('Asha');
    await makeAgent(asha, 'helper');
    // Pretend the duplicate check missed, as it can when two requests arrive together.
    const exists = mock.method(Agent, 'exists', () => ({ collation: async () => null }));
    try {
      const dup = await api().post('/api/agents').set('x-member-id', asha.id).send({ name: 'Helper' });
      assert.equal(dup.status, 409);
      assert.equal(dup.body.error.message, 'You already have an agent called Helper');
    } finally {
      exists.mock.restore();
    }
    assert.equal(await Agent.countDocuments(), 1);
  });

  it('lets only the owner change status, see the key or delete', async () => {
    const asha = await join('Asha');
    const ben = await join('Ben');
    const agent = await makeAgent(asha, 'asha-claude');

    const byBen = await api().patch(`/api/agents/${agent.id}`).set('x-member-id', ben.id).send({ status: 'working' });
    assert.equal(byBen.status, 403);
    assert.equal((await api().get(`/api/agents/${agent.id}/key`).set('x-member-id', ben.id)).status, 403);
    assert.equal((await api().delete(`/api/agents/${agent.id}`).set('x-member-id', ben.id)).status, 403);

    const byAsha = await api()
      .patch(`/api/agents/${agent.id}`)
      .set('x-member-id', asha.id)
      .send({ status: 'working', statusNote: 'on the auth refactor' });
    assert.equal(byAsha.status, 200);
    assert.equal(byAsha.body.status, 'working');
    assert.equal((await Agent.findById(agent.id)).statusNote, 'on the auth refactor');

    const key = await api().get(`/api/agents/${agent.id}/key`).set('x-member-id', asha.id);
    assert.equal(key.body.apiKey, agent.apiKey);
  });

  it('validates status updates', async () => {
    const asha = await join('Asha');
    const agent = await makeAgent(asha, 'asha-claude');
    const bad = await api().patch(`/api/agents/${agent.id}`).set('x-member-id', asha.id).send({ status: 'sleeping' });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.details[0].field, 'status');
    const empty = await api().patch(`/api/agents/${agent.id}`).set('x-member-id', asha.id).send({});
    assert.equal(empty.status, 400);
  });

  it('will not delete an agent that still has unfinished work', async () => {
    const asha = await join('Asha');
    const agent = await makeAgent(asha, 'asha-claude');
    const task = await assign(asha, agent);

    const blocked = await api().delete(`/api/agents/${agent.id}`).set('x-member-id', asha.id);
    assert.equal(blocked.status, 409);

    await Task.updateOne({ _id: task.id }, { status: 'done' });
    const ok = await api().delete(`/api/agents/${agent.id}`).set('x-member-id', asha.id);
    assert.equal(ok.status, 204);
    assert.equal(await Agent.countDocuments(), 0);
    assert.equal(await Task.countDocuments(), 0);
  });
});
