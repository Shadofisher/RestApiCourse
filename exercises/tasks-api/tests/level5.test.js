'use strict';
// LEVEL 5 - security: bearer tokens, roles, object-level authorization, limits.  (Module 13)
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

const ALICE = { Authorization: 'Bearer alice-token' };
const BOB = { Authorization: 'Bearer bob-token' };
const ADMIN = { Authorization: 'Bearer admin-token' };
const READER = { Authorization: 'Bearer reader-token' };

describe('Level 5: securing the API (createApp({ requireAuth: true }))', () => {
  let app;
  let aliceTask;
  before(async () => { app = await startApp({ requireAuth: true }); });
  after(() => app.stop());

  it('reading stays public: GET /tasks needs no token', async () => {
    assert.equal((await app.api('GET', '/tasks')).status, 200);
  });

  it('writing without a token is 401 with a WWW-Authenticate: Bearer header', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: 'x' } });
    assert.equal(r.status, 401);
    assert.match(r.headers.get('www-authenticate') || '', /Bearer/i, 'Tell the client HOW to authenticate');
  });

  it('a wrong token or a non-Bearer scheme is 401', async () => {
    assert.equal((await app.api('POST', '/tasks', { body: { title: 'x' }, headers: { Authorization: 'Bearer nope' } })).status, 401);
    assert.equal((await app.api('POST', '/tasks', { body: { title: 'x' }, headers: { Authorization: 'Basic YWxpY2U6eA==' } })).status, 401);
  });

  it('authentication is checked before the body (no token + bad body is still 401)', async () => {
    const r = await app.api('POST', '/tasks', { raw: 'not json', headers: { 'Content-Type': 'text/plain' } });
    assert.equal(r.status, 401);
  });

  it('a valid user token can create; the task records its owner', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: 'Alice task' }, headers: ALICE });
    assert.equal(r.status, 201);
    assert.equal(r.body.owner, 'alice', 'Store the owner (the user behind the token) on the task');
    aliceTask = r.body;
  });

  it('the client cannot spoof the owner', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: 'Spoof', owner: 'alice' }, headers: BOB });
    assert.equal(r.status, 201);
    assert.equal(r.body.owner, 'bob', 'owner comes from the token, never from the body');
  });

  it('a read-only token gets 403 on writes (authenticated but not allowed)', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: 'x' }, headers: READER });
    assert.equal(r.status, 403);
  });

  it('BOLA protection: Bob cannot modify or delete Alice\'s task (403)', async () => {
    assert.equal((await app.api('PATCH', `/tasks/${aliceTask.id}`, { body: { done: true }, headers: BOB })).status, 403);
    assert.equal((await app.api('PUT', `/tasks/${aliceTask.id}`, { body: { title: 'hacked' }, headers: BOB })).status, 403);
    assert.equal((await app.api('DELETE', `/tasks/${aliceTask.id}`, { headers: BOB })).status, 403);
    const still = await app.api('GET', `/tasks/${aliceTask.id}`);
    assert.equal(still.body.title, 'Alice task', 'The task must be unchanged');
  });

  it('the owner and an admin can modify', async () => {
    assert.equal((await app.api('PATCH', `/tasks/${aliceTask.id}`, { body: { done: true }, headers: ALICE })).status, 200);
    assert.equal((await app.api('DELETE', `/tasks/${aliceTask.id}`, { headers: ADMIN })).status, 204);
  });

  it('bodies larger than 100 KB are rejected with 413', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: 'big', padding: 'x'.repeat(120 * 1024) }, headers: ALICE });
    assert.equal(r.status, 413, 'Limit request body size to avoid memory exhaustion');
  });

  it('responses carry X-Content-Type-Options: nosniff', async () => {
    const r = await app.api('GET', '/tasks');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  });
});
