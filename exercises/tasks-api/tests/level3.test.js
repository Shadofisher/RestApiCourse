'use strict';
// LEVEL 3 - update and delete: PUT, PATCH, DELETE, 405 + Allow, 415.  (Module 11)
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

describe('Level 3: update and delete', () => {
  let app;
  let task;
  before(async () => {
    app = await startApp({ requireAuth: false });
    task = (await app.api('POST', '/tasks', { body: { title: 'Original', priority: 'high', done: true } })).body;
  });
  after(() => app.stop());

  it('PUT replaces the whole task (omitted fields return to defaults)', async () => {
    await new Promise((r) => setTimeout(r, 5));
    const r = await app.api('PUT', `/tasks/${task.id}`, { body: { title: 'Replaced' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.title, 'Replaced');
    assert.equal(r.body.priority, 'medium', 'PUT is a full replacement: an omitted priority goes back to "medium"');
    assert.equal(r.body.done, false, 'PUT is a full replacement: an omitted done goes back to false');
    assert.equal(r.body.createdAt, task.createdAt, 'createdAt never changes');
    assert.notEqual(r.body.updatedAt, task.updatedAt, 'updatedAt must change on every update');
  });

  it('PUT without a title is 422; PUT on a missing task is 404', async () => {
    assert.equal((await app.api('PUT', `/tasks/${task.id}`, { body: { done: true } })).status, 422);
    assert.equal((await app.api('PUT', '/tasks/99999', { body: { title: 'x' } })).status, 404);
  });

  it('PATCH changes only the fields sent', async () => {
    const r = await app.api('PATCH', `/tasks/${task.id}`, { body: { done: true } });
    assert.equal(r.status, 200);
    assert.equal(r.body.done, true);
    assert.equal(r.body.title, 'Replaced', 'PATCH must keep fields that were not sent');
  });

  it('PATCH validates what it receives (422) and ignores read-only fields', async () => {
    assert.equal((await app.api('PATCH', `/tasks/${task.id}`, { body: { done: 'yes' } })).status, 422);
    const r = await app.api('PATCH', `/tasks/${task.id}`, { body: { id: 777, title: 'Patched' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.id, task.id, 'The id must not change');
  });

  it('DELETE returns 204 with an empty body; the task is really gone', async () => {
    const r = await app.api('DELETE', `/tasks/${task.id}`);
    assert.equal(r.status, 204);
    assert.equal(r.text, '', '204 responses have no body');
    assert.equal((await app.api('GET', `/tasks/${task.id}`)).status, 404, 'After DELETE, GET must return 404');
    assert.equal((await app.api('DELETE', `/tasks/${task.id}`)).status, 404, 'Deleting again returns 404 (state is unchanged: idempotent)');
  });

  it('unsupported methods return 405 with an Allow header', async () => {
    const r = await app.api('DELETE', '/tasks');
    assert.equal(r.status, 405, 'DELETE /tasks (the whole collection) is not supported: 405');
    const allow = r.headers.get('allow') || '';
    assert.match(allow, /GET/, 'Allow should list GET');
    assert.match(allow, /POST/, 'Allow should list POST');
    const r2 = await app.api('PATCH', '/health');
    assert.equal(r2.status, 405);
    assert.match(r2.headers.get('allow') || '', /GET/);
  });

  it('POST with a non-JSON Content-Type returns 415', async () => {
    const r = await app.api('POST', '/tasks', { raw: 'title=hello', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    assert.equal(r.status, 415, 'Only application/json bodies are accepted');
  });
});
