'use strict';
/**
 * ============================================================================
 *  MODULE 14 PROJECT: write the test suite for the Notes API
 * ============================================================================
 *  This time YOU write the tests. The grader runs this file:
 *    1. against the correct Notes API     -> every test must PASS
 *    2. against 7 different buggy copies  -> for each, at least one test must FAIL
 *  A bug your tests miss "survives". Kill all 7 mutants!
 *
 *  Read the specification at the top of notes-api.js.
 *  Grade:   npm run check -- 14
 *  Run it:  node --test exercises/14-testing/notes-api.test.js
 *
 *  Tips
 *   - Check status codes AND headers AND bodies AND side effects.
 *   - "It returned 204" is not the same as "it was deleted". Go and look!
 *   - Each test should create its own data, so tests do not depend on each other.
 * ============================================================================
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createNotesApi } = require('./notes-api');

let server;
let base;

/** Tiny HTTP helper: api('POST', '/notes', { title: 'x' }) -> { status, headers, body } */
async function api(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : undefined };
}

before(async () => {
  server = createNotesApi();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }));

describe('Notes API', () => {
  // ---- Example tests (these pass, but they catch none of the bugs) -----------
  it('GET /notes returns 200 with a data array', async () => {
    const r = await api('GET', '/notes');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.body.data));
  });

  it('POST /notes returns the created note', async () => {
    const r = await api('POST', '/notes', { title: 'Hello' });
    assert.equal(r.body.title, 'Hello');
  });

  // ---- TODO: your tests -------------------------------------------------------
  // Ideas, one per behaviour in the spec:
  //  - creating returns 201 (exactly)
  //  - creating sends a Location header that leads to the note
  //  - an empty or whitespace title is rejected with 422
  //  - after DELETE, GET returns 404
  //  - GET of a missing id returns 404 (not 200!)
  //  - PATCH changes only the fields sent (create with a body, patch the title, check the body survived)
  //  - pagination: create 3+ notes, compare page=1&limit=2 with page=2&limit=2
});
