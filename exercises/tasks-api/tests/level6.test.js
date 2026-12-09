'use strict';
// LEVEL 6 - caching, concurrency, idempotency: ETag, If-None-Match, If-Match, Idempotency-Key.  (Module 15)
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

describe('Level 6: ETags and idempotency', () => {
  let app;
  let task;
  before(async () => {
    app = await startApp({ requireAuth: false });
    task = (await app.api('POST', '/tasks', { body: { title: 'Cache me' } })).body;
  });
  after(() => app.stop());

  it('GET /tasks/:id returns a quoted ETag header', async () => {
    const r = await app.api('GET', `/tasks/${task.id}`);
    assert.match(r.headers.get('etag') || '', /^"[^"]+"$/, 'ETags are quoted strings, e.g. "a1b2c3"');
  });

  it('If-None-Match with the current ETag returns 304 and no body', async () => {
    const etag = (await app.api('GET', `/tasks/${task.id}`)).headers.get('etag');
    const r = await app.api('GET', `/tasks/${task.id}`, { headers: { 'If-None-Match': etag } });
    assert.equal(r.status, 304);
    assert.equal(r.text, '');
  });

  it('the ETag changes when the task changes', async () => {
    const before1 = (await app.api('GET', `/tasks/${task.id}`)).headers.get('etag');
    await app.api('PATCH', `/tasks/${task.id}`, { body: { priority: 'high' } });
    const after1 = (await app.api('GET', `/tasks/${task.id}`)).headers.get('etag');
    assert.notEqual(before1, after1);
    const r = await app.api('GET', `/tasks/${task.id}`, { headers: { 'If-None-Match': before1 } });
    assert.equal(r.status, 200, 'A stale ETag means the client needs the new version: 200');
  });

  it('PATCH with a stale If-Match returns 412 and changes nothing', async () => {
    const r = await app.api('PATCH', `/tasks/${task.id}`, { body: { title: 'Lost update' }, headers: { 'If-Match': '"stale-etag"' } });
    assert.equal(r.status, 412);
    assert.notEqual((await app.api('GET', `/tasks/${task.id}`)).body.title, 'Lost update');
  });

  it('PUT/PATCH/DELETE with the current If-Match succeed', async () => {
    let etag = (await app.api('GET', `/tasks/${task.id}`)).headers.get('etag');
    const r = await app.api('PATCH', `/tasks/${task.id}`, { body: { done: true }, headers: { 'If-Match': etag } });
    assert.equal(r.status, 200);
    etag = r.headers.get('etag') || (await app.api('GET', `/tasks/${task.id}`)).headers.get('etag');
    assert.equal((await app.api('PUT', `/tasks/${task.id}`, { body: { title: 'Safe' }, headers: { 'If-Match': etag } })).status, 200);
    etag = (await app.api('GET', `/tasks/${task.id}`)).headers.get('etag');
    assert.equal((await app.api('DELETE', `/tasks/${task.id}`, { headers: { 'If-Match': '"old"' } })).status, 412);
    assert.equal((await app.api('DELETE', `/tasks/${task.id}`, { headers: { 'If-Match': etag } })).status, 204);
  });

  it('POST with the same Idempotency-Key twice creates ONE task and replays the response', async () => {
    const countBefore = (await app.api('GET', '/tasks')).body.data.length;
    const headers = { 'Idempotency-Key': 'key-123' };
    const first = await app.api('POST', '/tasks', { body: { title: 'Pay invoice' }, headers });
    const second = await app.api('POST', '/tasks', { body: { title: 'Pay invoice' }, headers });
    assert.equal(first.status, 201);
    assert.equal(second.status, 201, 'The replay returns the original status');
    assert.deepEqual(second.body, first.body, 'The replay returns the original body');
    assert.equal(second.headers.get('idempotent-replayed'), 'true', 'Mark replays with Idempotent-Replayed: true');
    assert.equal((await app.api('GET', '/tasks')).body.data.length, countBefore + 1, 'Only ONE task was created');
  });

  it('reusing an Idempotency-Key with a different body is 422', async () => {
    const headers = { 'Idempotency-Key': 'key-456' };
    await app.api('POST', '/tasks', { body: { title: 'A' }, headers });
    const r = await app.api('POST', '/tasks', { body: { title: 'B' }, headers });
    assert.equal(r.status, 422);
  });

  it('POST without an Idempotency-Key is not deduplicated', async () => {
    const a = await app.api('POST', '/tasks', { body: { title: 'Same' } });
    const b = await app.api('POST', '/tasks', { body: { title: 'Same' } });
    assert.notEqual(a.body.id, b.body.id);
  });
});
