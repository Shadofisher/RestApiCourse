'use strict';
// LEVEL 7 - versioning: /v2/tasks with a new representation and cursor pagination; deprecate v1.  (Module 17)
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

describe('Level 7: API v2 and deprecating v1', () => {
  let app;
  before(async () => {
    app = await startApp({ requireAuth: false });
    for (const [title, done] of [['One', false], ['Two', true], ['Three', false], ['Four', false], ['Five', true]]) {
      await app.api('POST', '/tasks', { body: { title, done } });
    }
  });
  after(() => app.stop());

  it('v1 responses announce deprecation: Deprecation, Sunset and Link rel="successor-version"', async () => {
    const r = await app.api('GET', '/tasks');
    assert.ok(r.headers.get('deprecation'), 'Send a Deprecation header on /tasks responses');
    assert.ok(!Number.isNaN(Date.parse(r.headers.get('sunset') || '')), 'Send a Sunset header with an HTTP date');
    assert.match(r.headers.get('link') || '', /<\/v2\/tasks>;\s*rel="successor-version"/, 'Link: </v2/tasks>; rel="successor-version"');
  });

  it('GET /v2/tasks/:id uses the v2 representation', async () => {
    const r = await app.api('GET', '/v2/tasks/2');
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'done', 'v2 replaces the boolean "done" with status: "open" | "done"');
    assert.equal(r.body.done, undefined, 'v2 no longer has "done"');
    assert.deepEqual(r.body._links, { self: { href: '/v2/tasks/2' } }, 'v2 includes hypermedia links');
    assert.equal((await app.api('GET', '/v2/tasks/999')).status, 404);
  });

  it('POST /v2/tasks accepts status and shares data with v1', async () => {
    const r = await app.api('POST', '/v2/tasks', { body: { title: 'From v2', status: 'done' } });
    assert.equal(r.status, 201);
    assert.match(r.headers.get('location') || '', /^\/v2\/tasks\/\d+$/);
    const v1 = await app.api('GET', `/tasks/${r.body.id}`);
    assert.equal(v1.body.done, true, 'v1 and v2 are two representations of the SAME data');
    assert.equal((await app.api('POST', '/v2/tasks', { body: { title: 'x', status: 'finished' } })).status, 422);
    assert.equal((await app.api('POST', '/v2/tasks', { body: { title: 'x', done: true } })).status, 422, '"done" is not a v2 field');
  });

  it('GET /v2/tasks uses cursor pagination with no duplicates or gaps', async () => {
    const seen = [];
    let cursor = null;
    let pages = 0;
    do {
      const r = await app.api('GET', `/v2/tasks?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      assert.equal(r.status, 200);
      assert.ok(r.body.page && 'nextCursor' in r.body.page && 'hasMore' in r.body.page, 'Return page: { limit, hasMore, nextCursor }');
      seen.push(...r.body.data.map((t) => t.id));
      cursor = r.body.page.nextCursor;
      assert.equal(r.body.page.hasMore, cursor !== null);
      pages++;
    } while (cursor && pages < 10);
    assert.deepEqual(seen, [1, 2, 3, 4, 5, 6], 'Every task exactly once, in id order');
    assert.equal(pages, 3);
  });

  it('a garbage cursor returns 400', async () => {
    assert.equal((await app.api('GET', '/v2/tasks?cursor=%%%garbage')).status, 400);
    assert.equal((await app.api('GET', '/v2/tasks?cursor=bm90LWpzb24')).status, 400);
  });
});
