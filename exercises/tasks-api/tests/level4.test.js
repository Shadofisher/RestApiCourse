'use strict';
// LEVEL 4 - querying: filter, search, sort, paginate, strict query validation.  (Module 12)
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

describe('Level 4: filtering, sorting and pagination', () => {
  let app;
  before(async () => {
    app = await startApp({ requireAuth: false });
    const seed = [
      ['Buy milk', 'low', true], ['Write report', 'high', false], ['Call Alice', 'medium', false],
      ['Book flights', 'high', true], ['Water plants', 'low', false], ['Fix bug #42', 'high', false],
      ['Read RFC 9110', 'medium', true], ['Plan sprint', 'medium', false],
    ];
    for (const [title, priority, done] of seed) {
      await app.api('POST', '/tasks', { body: { title, priority, done } });
      await new Promise((r) => setTimeout(r, 3));
    }
  });
  after(() => app.stop());

  it('responses include meta: page, limit, total, totalPages', async () => {
    const r = await app.api('GET', '/tasks');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.meta, { page: 1, limit: 20, total: 8, totalPages: 1 }, 'Default page is 1 and default limit is 20');
  });

  it('?done=true filters', async () => {
    const r = await app.api('GET', '/tasks?done=true');
    assert.equal(r.body.data.length, 3);
    assert.ok(r.body.data.every((t) => t.done === true));
    assert.equal(r.body.meta.total, 3, 'total counts AFTER filtering');
  });

  it('?priority=high filters', async () => {
    const r = await app.api('GET', '/tasks?priority=high');
    assert.deepEqual(r.body.data.map((t) => t.title).sort(), ['Book flights', 'Fix bug #42', 'Write report']);
  });

  it('?q= searches titles case-insensitively', async () => {
    const r = await app.api('GET', '/tasks?q=WRITE');
    assert.deepEqual(r.body.data.map((t) => t.title), ['Write report']);
  });

  it('?sort=title and ?sort=-title', async () => {
    const asc = (await app.api('GET', '/tasks?sort=title')).body.data.map((t) => t.title);
    assert.deepEqual(asc, [...asc].sort((a, b) => a.localeCompare(b)));
    const desc = (await app.api('GET', '/tasks?sort=-title')).body.data.map((t) => t.title);
    assert.deepEqual(desc, [...asc].reverse());
  });

  it('?sort=-priority orders high, medium, low (by meaning, not alphabet)', async () => {
    const r = await app.api('GET', '/tasks?sort=-priority');
    const p = r.body.data.map((t) => t.priority);
    assert.deepEqual(p, ['high', 'high', 'high', 'medium', 'medium', 'medium', 'low', 'low']);
  });

  it('?sort=-createdAt returns newest first', async () => {
    const r = await app.api('GET', '/tasks?sort=-createdAt');
    assert.equal(r.body.data[0].title, 'Plan sprint');
  });

  it('?page=2&limit=3 returns the right slice and meta', async () => {
    const r = await app.api('GET', '/tasks?page=2&limit=3');
    assert.equal(r.body.data.length, 3);
    assert.deepEqual(r.body.data.map((t) => t.title), ['Book flights', 'Water plants', 'Fix bug #42']);
    assert.deepEqual(r.body.meta, { page: 2, limit: 3, total: 8, totalPages: 3 });
  });

  it('filters, sorting and paging combine', async () => {
    const r = await app.api('GET', '/tasks?done=false&sort=title&limit=2&page=2');
    // open tasks sorted by title: Call Alice, Fix bug #42 | Plan sprint, Water plants | Write report
    assert.deepEqual(r.body.data.map((t) => t.title), ['Plan sprint', 'Water plants']);
    assert.equal(r.body.meta.total, 5);
  });

  it('invalid query values return 400', async () => {
    for (const qs of ['done=yes', 'priority=urgent', 'sort=colour', 'limit=0', 'limit=101', 'page=0', 'page=abc']) {
      const r = await app.api('GET', `/tasks?${qs}`);
      assert.equal(r.status, 400, `GET /tasks?${qs} should be 400 Bad Request`);
    }
  });

  it('unknown query parameters return 400 (catches typos like ?prority=high)', async () => {
    const r = await app.api('GET', '/tasks?prority=high');
    assert.equal(r.status, 400);
  });

  it('titles are trimmed; blank or over-long titles are rejected', async () => {
    const r = await app.api('POST', '/tasks', { body: { title: '   Tidy desk   ' } });
    assert.equal(r.body.title, 'Tidy desk', 'Trim surrounding whitespace');
    assert.equal((await app.api('POST', '/tasks', { body: { title: '    ' } })).status, 422, 'A whitespace-only title is invalid');
    assert.equal((await app.api('POST', '/tasks', { body: { title: 'x'.repeat(201) } })).status, 422, 'Titles longer than 200 characters are invalid');
  });
});
