'use strict';
// LEVEL 1 - the skeleton: health check, listing, JSON responses, 404s.  (Module 11)
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

describe('Level 1: a server that speaks JSON', () => {
  let app;
  before(async () => { app = await startApp({ requireAuth: false }); });
  after(() => app.stop());

  it('GET /health returns 200 {"status":"ok"} as JSON', async () => {
    const r = await app.api('GET', '/health');
    assert.equal(r.status, 200, 'GET /health should return 200');
    assert.match(r.headers.get('content-type') || '', /application\/json/, 'Content-Type should be application/json');
    assert.deepEqual(r.body, { status: 'ok' });
  });

  it('GET /tasks returns 200 with {"data": []} when there are no tasks', async () => {
    const r = await app.api('GET', '/tasks');
    assert.equal(r.status, 200, 'GET /tasks should return 200');
    assert.match(r.headers.get('content-type') || '', /application\/json/, 'Content-Type should be application/json');
    assert.ok(r.body && Array.isArray(r.body.data), 'The body should be an object with a "data" array: {"data": []}');
    assert.equal(r.body.data.length, 0, 'A brand-new server has no tasks');
  });

  it('an unknown path returns 404 with an application/problem+json body', async () => {
    const r = await app.api('GET', '/nope');
    assert.equal(r.status, 404, 'Unknown paths must return 404');
    assert.match(r.headers.get('content-type') || '', /application\/problem\+json/, 'Errors should use Content-Type: application/problem+json');
    assert.equal(r.body.status, 404, 'The problem body should include "status": 404');
    assert.ok(r.body.title, 'The problem body should include a "title"');
  });
});
