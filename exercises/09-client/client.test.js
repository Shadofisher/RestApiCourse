'use strict';
// Grader for module 9. Starts a private copy of the practice API, then exercises your client.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createPracticeApi } = require('../../practice-api/server');

const clientPath = process.env.TRAINER_SOLUTIONS
  ? path.join(__dirname, '..', '..', 'solutions', '09-client', 'client.js')
  : path.join(__dirname, 'client.js');

describe('Module 9: Bookshelf client library', () => {
  let server;
  let client;
  const log = () => server.state.log;

  before(async () => {
    server = createPracticeApi({ quiet: true });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    process.env.BOOKSHELF_URL = `http://127.0.0.1:${server.address().port}`;
    client = require(clientPath);
  });
  after(() => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }));

  it('getToken returns a token; a wrong password rejects with ApiError status 401', async () => {
    const token = await client.getToken('editor', 'editor123');
    assert.match(String(token), /^tok_/, 'Return the access_token string itself');
    await assert.rejects(client.getToken('editor', 'nope'), (e) => {
      assert.ok(e instanceof client.ApiError, 'Throw an ApiError for error responses');
      assert.equal(e.status, 401);
      return true;
    });
  });

  it('getBook returns the book, or null for 404', async () => {
    const b = await client.getBook(3);
    assert.equal(b && b.title, 'Dune');
    assert.equal(await client.getBook(9999), null, 'A 404 should become null, not an exception');
  });

  it('listAllBooks follows pagination and returns all 24 books', async () => {
    const before = log().length;
    const all = await client.listAllBooks();
    assert.equal(all.length, 24, 'Expected every book across all pages');
    assert.equal(new Set(all.map((b) => b.id)).size, 24, 'No duplicates');
    const pageCalls = log().slice(before).filter((e) => e.method === 'GET' && e.path === '/api/v1/books');
    assert.ok(pageCalls.length >= 1, 'listAllBooks should call GET /api/v1/books');
  });

  it('listAllBooks passes filters to the API (and still pages through them)', async () => {
    const before = log().length;
    const scifi = await client.listAllBooks({ genre: 'sci-fi' });
    assert.equal(scifi.length, 7);
    assert.ok(scifi.every((b) => b.genre === 'sci-fi'));
    const calls = log().slice(before).filter((e) => e.path === '/api/v1/books');
    assert.ok(calls.every((e) => e.query.genre === 'sci-fi'), 'Send the filter as a query parameter: ?genre=sci-fi');
  });

  it('really follows links.next (works when results span several pages)', async () => {
    // Force small pages: add 60 books so that even limit=50 needs two pages.
    const token = await client.getToken('admin', 'admin123');
    for (let i = 0; i < 40; i++) {
      await fetch(`${process.env.BOOKSHELF_URL}/api/v1/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: `Filler ${i}`, author: 'Bot', year: 2000, genre: 'mystery' }),
      });
    }
    const all = await client.listAllBooks();
    assert.equal(all.length, 64, 'Keep requesting links.next until it is null');
  });

  it('createBook returns { book, location }; invalid data rejects with ApiError 422 + problem.errors', async () => {
    const token = await client.getToken('editor', 'editor123');
    const { book, location } = await client.createBook(token, { title: 'Kindred', author: 'Octavia E. Butler', year: 1979, genre: 'sci-fi' });
    assert.equal(book.title, 'Kindred');
    assert.equal(location, `/api/v1/books/${book.id}`, 'Return the Location header value');
    await assert.rejects(client.createBook(token, { title: 'Bad', author: 'X', year: 'nineteen', genre: 'sci-fi' }), (e) => {
      assert.equal(e.status, 422);
      assert.ok(Array.isArray(e.problem && e.problem.errors), 'Attach the parsed problem body as e.problem');
      return true;
    });
  });

  it('updateBookSafely sends If-Match with the current ETag', async () => {
    const token = await client.getToken('editor', 'editor123');
    const before = log().length;
    const updated = await client.updateBookSafely(token, 5, { available: false });
    assert.equal(updated.available, false);
    const patch = log().slice(before).find((e) => e.method === 'PATCH' && e.path === '/api/v1/books/5');
    assert.ok(patch, 'Send a PATCH to /api/v1/books/5');
    assert.match(patch.headers['if-match'] || '', /^"[0-9a-f]+"$/, 'Send the ETag you received in an If-Match header');
    assert.equal(patch.status, 200);
  });

  it('fetchWithRetry retries 503s (respecting Retry-After) until success', async () => {
    const before = log().length;
    const res = await client.fetchWithRetry(`${process.env.BOOKSHELF_URL}/api/v1/flaky`, { headers: { 'X-Client-Id': 'grader-1' } });
    assert.equal(res.status, 200, 'The flaky endpoint succeeds on the 3rd attempt');
    const calls = log().slice(before).filter((e) => e.path === '/api/v1/flaky');
    assert.equal(calls.length, 3, 'Exactly 2 failures + 1 success');
  });

  it('fetchWithRetry does NOT retry a 404', async () => {
    const before = log().length;
    const res = await client.fetchWithRetry(`${process.env.BOOKSHELF_URL}/api/v1/books/9999`);
    assert.equal(res.status, 404);
    assert.equal(log().slice(before).length, 1, 'A 404 is permanent: one request only');
  });
});
