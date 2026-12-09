'use strict';
// LEVEL 2 - create and read: POST /tasks, GET /tasks/:id, validation basics.  (Module 11)
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

describe('Level 2: create and read tasks', () => {
  let app;
  before(async () => { app = await startApp({ requireAuth: false }); });
  after(() => app.stop());

  it('POST /tasks creates a task: 201, Location header and defaults', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: 'Write tests' } });
    assert.equal(r.status, 201, 'Creating a resource must return 201 Created');
    assert.match(r.headers.get('location') || '', /^\/tasks\/\d+$/, 'Send a Location header like /tasks/1');
    assert.equal(r.body.title, 'Write tests');
    assert.equal(r.body.done, false, 'done should default to false');
    assert.equal(r.body.priority, 'medium', 'priority should default to "medium"');
    assert.ok(Number.isInteger(r.body.id), 'The server assigns an integer id');
    assert.ok(!Number.isNaN(Date.parse(r.body.createdAt)), 'createdAt should be an ISO 8601 date string');
    assert.ok(!Number.isNaN(Date.parse(r.body.updatedAt)), 'updatedAt should be an ISO 8601 date string');
  });

  it('the Location header points to the new task', async () => {
    const created = await app.api('POST', '/tasks', { body: { title: 'Follow the Location', priority: 'high', done: true } });
    const r = await app.api('GET', created.headers.get('location'));
    assert.equal(r.status, 200, 'GET on the Location URL should return 200');
    assert.deepEqual(r.body, created.body, 'GET should return the same task that POST returned');
  });

  it('GET /tasks lists created tasks', async () => {
    const r = await app.api('GET', '/tasks');
    assert.ok(r.body.data.length >= 2, 'Both created tasks should be listed');
    assert.ok(r.body.data.some((t) => t.title === 'Write tests'));
  });

  it('GET /tasks/:id returns 404 for a task that does not exist', async () => {
    const r = await app.api('GET', '/tasks/99999');
    assert.equal(r.status, 404);
    assert.match(r.headers.get('content-type') || '', /problem\+json/);
  });

  it('GET /tasks/abc (not a number) returns 404, never 500', async () => {
    const r = await app.api('GET', '/tasks/abc');
    assert.equal(r.status, 404);
  });

  it('malformed JSON returns 400 Bad Request', async () => {
    const r = await app.api('POST', '/tasks', { raw: '{"title": "oops"', headers: { 'Content-Type': 'application/json' } });
    assert.equal(r.status, 400, 'A body that is not valid JSON is a 400');
  });

  it('a JSON array instead of an object returns 400', async () => {
    const r = await app.api('POST', '/tasks', { body: [{ title: 'x' }] });
    assert.equal(r.status, 400);
  });

  it('missing title returns 422 with an "errors" array naming the field', async () => {
    const r = await app.api('POST', '/tasks', { body: { priority: 'low' } });
    assert.equal(r.status, 422, 'Well-formed JSON with invalid content is 422');
    assert.ok(Array.isArray(r.body.errors), 'Include an "errors" array in the problem body');
    assert.ok(r.body.errors.some((e) => e.field === 'title'), 'One error should have field "title"');
  });

  it('wrong types and unknown fields are all reported together (422)', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: 'ok', done: 'yes', priority: 'urgent', colour: 'red' } });
    assert.equal(r.status, 422);
    const fields = r.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['colour', 'done', 'priority'], 'Report every invalid field at once: done, priority and the unknown field colour');
  });

  it('the client cannot choose the id', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: 'Sneaky', id: 424242 } });
    assert.equal(r.status, 201, 'Read-only fields such as id are ignored, not an error');
    assert.notEqual(r.body.id, 424242, 'The server must assign ids, never the client');
  });
});
