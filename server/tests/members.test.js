import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Member } from '../src/models/index.js';
import { api, clearDb, closeTestDb, connectTestDb } from './helpers.js';

before(() => connectTestDb('members'));
beforeEach(clearDb);
after(closeTestDb);

describe('health', () => {
  it('reports the database as up', async () => {
    const res = await api().get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true, db: 'up' });
  });
});

describe('POST /api/members (join)', () => {
  it('creates a teammate and stores it', async () => {
    const res = await api().post('/api/members').send({ name: '  Asha ' });
    assert.equal(res.status, 201);
    assert.equal(res.body.name, 'Asha');
    assert.ok(res.body.id);
    assert.equal(res.body._id, undefined, 'responses use id, not _id');
    assert.equal(await Member.countDocuments(), 1);
  });

  it('signs in as the existing teammate when the name is taken, ignoring case', async () => {
    const first = await api().post('/api/members').send({ name: 'Asha' });
    const again = await api().post('/api/members').send({ name: 'asha' });
    assert.equal(again.status, 200);
    assert.equal(again.body.id, first.body.id);
    assert.equal(await Member.countDocuments(), 1);
  });

  it('rejects names that are too short, too long or have odd characters', async () => {
    for (const name of ['A', 'x'.repeat(41), '<script>', '']) {
      const res = await api().post('/api/members').send({ name });
      assert.equal(res.status, 400, `name ${JSON.stringify(name)}`);
      assert.equal(res.body.error.message, 'Validation failed');
      assert.equal(res.body.error.details[0].field, 'name');
    }
    assert.equal(await Member.countDocuments(), 0);
  });

  it('rejects a missing body', async () => {
    const res = await api().post('/api/members');
    assert.equal(res.status, 400);
  });
});

describe('GET /api/members/:id', () => {
  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    assert.equal((await api().get('/api/members/not-an-id')).status, 400);
    assert.equal((await api().get('/api/members/0123456789abcdef01234567')).status, 404);
  });
});

describe('error handling', () => {
  it('returns 400 for malformed JSON', async () => {
    const res = await api().post('/api/members').set('Content-Type', 'application/json').send('{"name": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Request body is not valid JSON');
  });

  it('returns a JSON 404 for unknown API routes', async () => {
    const res = await api().get('/api/nope');
    assert.equal(res.status, 404);
    assert.match(res.body.error.message, /No route/);
  });
});
