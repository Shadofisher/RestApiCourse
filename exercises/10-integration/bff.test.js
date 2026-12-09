'use strict';
// Grader for module 10: your Book Finder backend-for-frontend against a private practice API.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createPracticeApi } = require('../../practice-api/server');

const target = process.env.TRAINER_SOLUTIONS
  ? path.join(__dirname, '..', '..', 'solutions', '10-integration', 'server.js')
  : path.join(__dirname, 'server.js');

const listen = (srv) => new Promise((r) => srv.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${srv.address().port}`)));
const close = (srv) => new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); });

describe('Module 10: Book Finder backend-for-frontend', () => {
  let upstream; let upstreamUrl; let bff; let bffUrl;
  const log = () => upstream.state.log;
  const get = async (p) => {
    const r = await fetch(bffUrl + p);
    return { status: r.status, headers: r.headers, body: await r.json().catch(() => null) };
  };

  before(async () => {
    upstream = createPracticeApi({ quiet: true });
    upstreamUrl = await listen(upstream);
    const { createBff } = require(target);
    bff = createBff({ upstream: upstreamUrl, cacheTtlMs: 5000 });
    bffUrl = await listen(bff);
  });
  after(async () => { await close(bff); await close(upstream); });

  it('serves the web UI at /', async () => {
    const r = await fetch(bffUrl + '/');
    await r.text();
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') || '', /text\/html/);
  });

  it('GET /app/books returns a UI-shaped page of 12 items', async () => {
    const r = await get('/app/books');
    assert.equal(r.status, 200, 'Implement searchBooks (TODO 2)');
    assert.equal(r.body.items.length, 12, 'Ask the upstream for limit=12');
    assert.equal(r.body.total, 24);
    assert.equal(r.body.totalPages, 2);
    assert.equal(r.body.page, 1);
    assert.deepEqual(Object.keys(r.body.items[0]).sort(), ['author', 'available', 'genre', 'id', 'label', 'title', 'year'],
      'Each item has exactly: id, title, author, year, genre, available, label');
    assert.equal(r.body.items[0].label, 'Nineteen Eighty-Four (1949)', 'label = "Title (year)"');
  });

  it('maps search/genre/page onto the upstream q/genre/page parameters', async () => {
    const before = log().length;
    const r = await get('/app/books?search=asimov');
    assert.deepEqual(r.body.items.map((b) => b.title).sort(), ['Foundation', 'I, Robot']);
    const call = log().slice(before).find((e) => e.path === '/api/v1/books');
    assert.equal(call.query.q, 'asimov', 'Send the search term upstream as ?q=');
    assert.equal(call.query.limit, '12');
    const f = await get('/app/books?genre=fantasy&page=1');
    assert.ok(f.body.items.length > 0 && f.body.items.every((b) => b.genre === 'fantasy'));
    const p2 = await get('/app/books?page=2');
    assert.equal(p2.body.page, 2);
    assert.equal(p2.body.items.length, 12);
  });

  it('caches searches: the second identical call is a HIT and does not reach the upstream', async () => {
    const a = await get('/app/books?search=king');
    assert.equal(a.headers.get('x-cache'), 'MISS');
    const before = log().filter((e) => e.path === '/api/v1/books').length;
    const b = await get('/app/books?search=king');
    assert.equal(b.headers.get('x-cache'), 'HIT', 'Serve repeated searches from the cache');
    assert.equal(log().filter((e) => e.path === '/api/v1/books').length, before, 'A cache HIT must not call the upstream');
    assert.deepEqual(b.body, a.body);
  });

  it('GET /app/books/3 combines the book and its reviews', async () => {
    const before = log().length;
    const r = await get('/app/books/3');
    assert.equal(r.status, 200, 'Implement bookDetail (TODO 3)');
    assert.equal(r.body.book.title, 'Dune');
    assert.equal(r.body.book.label, 'Dune (1965)');
    assert.equal(r.body.reviewCount, 2);
    assert.equal(r.body.averageRating, 4.5);
    assert.ok(r.body.reviews.every((x) => x.rating && x.author), 'reviews: [{ id, rating, comment, author, createdAt }]');
    const paths = log().slice(before).map((e) => e.path).sort();
    assert.deepEqual(paths, ['/api/v1/books/3', '/api/v1/books/3/reviews'], 'Call both upstream endpoints');
  });

  it('averageRating is null for a book with no reviews', async () => {
    const r = await get('/app/books/1');
    assert.equal(r.body.reviewCount, 0);
    assert.equal(r.body.averageRating, null);
  });

  it('maps an upstream 404 to 404 { error }', async () => {
    const r = await get('/app/books/9999');
    assert.equal(r.status, 404, 'Implement the error mapping (TODO 5)');
    assert.equal(typeof r.body.error, 'string');
  });

  it('posts reviews with the SERVICE token; the browser never needs or sees a token', async () => {
    const before = log().length;
    const r = await fetch(`${bffUrl}/app/books/9/reviews`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 4, comment: 'Lovely' }),
    });
    const body = await r.json();
    assert.equal(r.status, 201, 'Implement postReview (TODO 4) and serviceToken (TODO 1)');
    assert.equal(body.rating, 4);
    assert.equal(body.author, 'reader', 'The review is posted as the service account');
    assert.ok(!JSON.stringify(body).includes('tok_'), 'Never leak the token to the browser');
    const upstreamPost = log().slice(before).find((e) => e.method === 'POST' && e.path === '/api/v1/books/9/reviews');
    assert.match(upstreamPost.headers.authorization || '', /^Bearer tok_/);
  });

  it('reuses the service token instead of logging in on every request', async () => {
    const before = log().length;
    for (const rating of [5, 3]) {
      const r = await fetch(`${bffUrl}/app/books/10/reviews`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating, comment: 'x' }) });
      assert.equal(r.status, 201, 'Posting a review should succeed');
    }
    const logins = log().slice(before).filter((e) => e.path === '/api/v1/auth/token');
    assert.equal(logins.length, 0, 'The token from the previous test is still valid: reuse it');
  });

  it('maps upstream validation errors to 422 { error, fields }', async () => {
    const r = await fetch(`${bffUrl}/app/books/3/reviews`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: 9 }) });
    const body = await r.json();
    assert.equal(r.status, 422);
    assert.ok(Array.isArray(body.fields) && body.fields.includes('rating'), 'List the invalid field names in "fields"');
  });

  it('returns 502 when the Bookshelf API is down', async () => {
    const { createBff } = require(target);
    const dead = createBff({ upstream: 'http://127.0.0.1:9', cacheTtlMs: 0 });
    const deadUrl = await listen(dead);
    try {
      const r = await fetch(deadUrl + '/app/books');
      assert.equal(r.status, 502, 'Connection failures upstream become 502 Bad Gateway');
    } finally {
      await close(dead);
    }
  });
});
