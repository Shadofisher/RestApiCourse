'use strict';
// CAPSTONE ACCEPTANCE TESTS - Library Lending API (module 20). The specification is in lessons/20-capstone.md.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const target = process.env.TRAINER_SOLUTIONS
  ? path.join(__dirname, '..', '..', 'solutions', '20-capstone', 'server.js')
  : path.join(__dirname, 'server.js');

const KEY = { 'X-API-Key': 'librarian-key' };
const DAY = 24 * 3600 * 1000;

describe('Capstone: Library Lending API', () => {
  let server; let base;
  let clock = Date.parse('2026-03-01T09:00:00Z');

  async function api(method, p, { body, headers = {}, raw } = {}) {
    const h = { ...headers };
    let payload = raw;
    if (body !== undefined) { payload = JSON.stringify(body); h['Content-Type'] = h['Content-Type'] || 'application/json'; }
    const r = await fetch(base + p, { method, headers: h, body: payload });
    const text = await r.text();
    let parsed = text;
    try { parsed = text ? JSON.parse(text) : undefined; } catch { /* text */ }
    return { status: r.status, headers: r.headers, body: parsed };
  }
  const k = (method, p, opts = {}) => api(method, p, { ...opts, headers: { ...KEY, ...(opts.headers || {}) } });

  before(async () => {
    const { createApp } = require(target);
    server = createApp({ now: () => clock });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }));

  describe('basics', () => {
    it('GET /health -> 200 {"status":"ok"}', async () => {
      const r = await api('GET', '/health');
      assert.equal(r.status, 200);
      assert.deepEqual(r.body, { status: 'ok' });
    });
    it('unknown paths -> 404 problem+json; wrong methods -> 405 + Allow', async () => {
      const r = await api('GET', '/nope');
      assert.equal(r.status, 404);
      assert.match(r.headers.get('content-type') || '', /problem\+json/);
      const m = await k('PUT', '/books');
      assert.equal(m.status, 405);
      assert.match(m.headers.get('allow') || '', /GET/);
    });
  });

  describe('security', () => {
    it('writes and member data need X-API-Key (401 with WWW-Authenticate)', async () => {
      const a = await api('POST', '/books', { body: { title: 'x', author: 'y' } });
      assert.equal(a.status, 401);
      assert.ok(a.headers.get('www-authenticate'), 'Send a WWW-Authenticate header with 401');
      assert.equal((await api('GET', '/members')).status, 401, 'Member data is personal: GET /members requires the key');
      assert.equal((await api('POST', '/books', { body: { title: 'x', author: 'y' }, headers: { 'X-API-Key': 'wrong' } })).status, 401);
    });
    it('the book catalogue is public', async () => {
      assert.equal((await api('GET', '/books')).status, 200);
    });
    it('malformed JSON -> 400; non-JSON content type -> 415', async () => {
      assert.equal((await k('POST', '/books', { raw: '{bad', headers: { 'Content-Type': 'application/json' } })).status, 400);
      assert.equal((await k('POST', '/books', { raw: 'title=x', headers: { 'Content-Type': 'text/plain' } })).status, 415);
    });
  });

  describe('books', () => {
    it('POST /books -> 201 + Location; copies defaults to 1; availableCopies is computed', async () => {
      const r = await k('POST', '/books', { body: { title: 'Dune', author: 'Frank Herbert', copies: 2 } });
      assert.equal(r.status, 201);
      assert.equal(r.headers.get('location'), `/books/${r.body.id}`);
      assert.equal(r.body.availableCopies, 2);
      const one = await k('POST', '/books', { body: { title: 'Emma', author: 'Jane Austen' } });
      assert.equal(one.body.copies, 1);
    });
    it('invalid books -> 422 listing every bad field', async () => {
      const r = await k('POST', '/books', { body: { title: '', copies: 0, colour: 'red' } });
      assert.equal(r.status, 422);
      assert.deepEqual(r.body.errors.map((e) => e.field).sort(), ['author', 'colour', 'copies', 'title']);
    });
    it('GET /books paginates with meta', async () => {
      for (let i = 0; i < 3; i++) await k('POST', '/books', { body: { title: `Filler ${i}`, author: 'Bot' } });
      const r = await api('GET', '/books?limit=2&page=2');
      assert.equal(r.status, 200);
      assert.equal(r.body.data.length, 2);
      assert.deepEqual(r.body.meta, { page: 2, limit: 2, total: 5, totalPages: 3 });
      assert.equal((await api('GET', '/books?limit=0')).status, 400);
    });
    it('GET /books/:id has an ETag; If-None-Match -> 304; PATCH with stale If-Match -> 412', async () => {
      const g = await api('GET', '/books/1');
      const tag = g.headers.get('etag');
      assert.ok(tag, 'Send an ETag');
      assert.equal((await api('GET', '/books/1', { headers: { 'If-None-Match': tag } })).status, 304);
      assert.equal((await k('PATCH', '/books/1', { body: { title: 'Dune!' }, headers: { 'If-Match': '"stale"' } })).status, 412);
      const ok = await k('PATCH', '/books/1', { body: { title: 'Dune' }, headers: { 'If-Match': tag } });
      assert.equal(ok.status, 200);
    });
    it('GET /books/9999 -> 404', async () => {
      assert.equal((await api('GET', '/books/9999')).status, 404);
    });
  });

  describe('members', () => {
    it('POST /members -> 201; email must be valid and unique (409)', async () => {
      const r = await k('POST', '/members', { body: { name: 'Ada Lovelace', email: 'ada@example.com' } });
      assert.equal(r.status, 201);
      assert.equal(r.headers.get('location'), `/members/${r.body.id}`);
      assert.equal((await k('POST', '/members', { body: { name: 'Ada 2', email: 'ADA@example.com' } })).status, 409, 'Emails are unique (case-insensitive)');
      assert.equal((await k('POST', '/members', { body: { name: 'X', email: 'not-an-email' } })).status, 422);
      await k('POST', '/members', { body: { name: 'Grace Hopper', email: 'grace@example.com' } });
    });
  });

  describe('loans and business rules', () => {
    let loanId;
    it('POST /loans -> 201 with dueAt = loanedAt + days (default 14) and status "active"', async () => {
      const r = await k('POST', '/loans', { body: { memberId: 1, bookId: 1 } });
      assert.equal(r.status, 201);
      assert.equal(r.headers.get('location'), `/loans/${r.body.id}`);
      assert.equal(r.body.status, 'active');
      assert.equal(r.body.returnedAt, null);
      assert.equal(Date.parse(r.body.dueAt) - Date.parse(r.body.loanedAt), 14 * DAY);
      loanId = r.body.id;
      assert.equal((await api('GET', '/books/1')).body.availableCopies, 1, 'Lending a copy reduces availableCopies');
    });
    it('a loan for an unknown member or book -> 422 naming the field', async () => {
      const r = await k('POST', '/loans', { body: { memberId: 999, bookId: 1 } });
      assert.equal(r.status, 422);
      assert.ok(r.body.errors.some((e) => e.field === 'memberId'));
      const b = await k('POST', '/loans', { body: { memberId: 1, bookId: 999 } });
      assert.equal(b.status, 422);
    });
    it('no copies left -> 409 Conflict', async () => {
      assert.equal((await k('POST', '/loans', { body: { memberId: 2, bookId: 1 } })).status, 201, 'the second copy of book 1');
      assert.equal((await k('POST', '/loans', { body: { memberId: 2, bookId: 1 } })).status, 409, 'both copies are out');
    });
    it('a member may hold at most 3 active loans -> 409', async () => {
      assert.equal((await k('POST', '/loans', { body: { memberId: 1, bookId: 3, days: 7 } })).status, 201);
      assert.equal((await k('POST', '/loans', { body: { memberId: 1, bookId: 4 } })).status, 201);
      assert.equal((await k('POST', '/loans', { body: { memberId: 1, bookId: 5 } })).status, 409, 'Ada already has 3 loans');
    });
    it('a book with active loans cannot be deleted (409)', async () => {
      assert.equal((await k('DELETE', '/books/1')).status, 409);
    });
    it('POST /loans/:id/return -> 200 status "returned"; returning again -> 409', async () => {
      const r = await k('POST', `/loans/${loanId}/return`);
      assert.equal(r.status, 200);
      assert.equal(r.body.status, 'returned');
      assert.ok(r.body.returnedAt);
      assert.equal((await k('POST', `/loans/${loanId}/return`)).status, 409);
      assert.equal((await api('GET', '/books/1')).body.availableCopies, 1, 'The returned copy is available again');
    });
    it('loans become "overdue" when time passes', async () => {
      clock += 8 * DAY; // the 7-day loan of book 3 is now overdue
      const r = await k('GET', '/members/1/loans?status=overdue');
      assert.equal(r.status, 200);
      assert.equal(r.body.data.length, 1);
      assert.equal(r.body.data[0].bookId, 3);
      const all = await k('GET', '/loans?status=overdue');
      assert.equal(all.body.data.length, 1);
      assert.equal((await k('GET', '/loans?status=late')).status, 400);
    });
    it('members with overdue loans cannot borrow more (409)', async () => {
      assert.equal((await k('POST', '/loans', { body: { memberId: 1, bookId: 5 } })).status, 409);
    });
    it('GET /members/:id shows the number of active loans', async () => {
      const r = await k('GET', '/members/1');
      assert.equal(r.status, 200);
      assert.equal(r.body.activeLoans, 2);
    });
  });
});
