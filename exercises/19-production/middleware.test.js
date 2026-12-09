'use strict';
// Grader for module 19: production middleware.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');

const target = process.env.TRAINER_SOLUTIONS
  ? path.join(__dirname, '..', '..', 'solutions', '19-production', 'middleware.js')
  : path.join(__dirname, 'middleware.js');
const mw = require(target);

async function withServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    return await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((r) => { server.closeAllConnections?.(); server.close(r); });
  }
}

describe('Module 19: production middleware', () => {
  it('rate limiter: allows bursts up to capacity, then 429 with Retry-After', async () => {
    let clock = 1_000_000;
    const limit = mw.createRateLimiter({ capacity: 3, refillPerSec: 1, now: () => clock, keyFn: () => 'k' });
    await withServer((req, res) => { if (limit(req, res)) { res.writeHead(200); res.end('ok'); } }, async (url) => {
      const statuses = [];
      const remaining = [];
      for (let i = 0; i < 4; i++) {
        const r = await fetch(url);
        statuses.push(r.status);
        remaining.push(r.headers.get('x-ratelimit-remaining'));
        if (i === 3) {
          assert.ok(Number(r.headers.get('retry-after')) >= 1, '429 must include Retry-After (seconds)');
          assert.match(r.headers.get('content-type') || '', /problem\+json/);
        }
      }
      assert.deepEqual(statuses, [200, 200, 200, 429], 'Capacity 3: three requests pass, the 4th is limited');
      assert.deepEqual(remaining, ['2', '1', '0', '0'], 'X-RateLimit-Remaining counts down');
    });
  });

  it('rate limiter: tokens refill over time', async () => {
    let clock = 0;
    const limit = mw.createRateLimiter({ capacity: 2, refillPerSec: 2, now: () => clock, keyFn: () => 'k' });
    await withServer((req, res) => { if (limit(req, res)) { res.writeHead(200); res.end(); } }, async (url) => {
      assert.equal((await fetch(url)).status, 200);
      assert.equal((await fetch(url)).status, 200);
      assert.equal((await fetch(url)).status, 429);
      clock += 500; // half a second at 2 tokens/s = 1 token
      assert.equal((await fetch(url)).status, 200, 'After 0.5s at 2 tokens/s one more request is allowed');
      assert.equal((await fetch(url)).status, 429);
      clock += 10_000;
      assert.equal((await fetch(url)).status, 200);
    });
  });

  it('rate limiter: separate buckets per key', async () => {
    const limit = mw.createRateLimiter({ capacity: 1, refillPerSec: 0.001, keyFn: (req) => req.headers['x-api-key'] });
    await withServer((req, res) => { if (limit(req, res)) { res.writeHead(200); res.end(); } }, async (url) => {
      assert.equal((await fetch(url, { headers: { 'X-Api-Key': 'a' } })).status, 200);
      assert.equal((await fetch(url, { headers: { 'X-Api-Key': 'a' } })).status, 429);
      assert.equal((await fetch(url, { headers: { 'X-Api-Key': 'b' } })).status, 200, 'Client b has its own bucket');
    });
  });

  it('requestId: generates an id, or reuses a valid incoming one', async () => {
    await withServer((req, res) => { const id = mw.requestId(req, res); res.writeHead(200); res.end(String(id)); }, async (url) => {
      const a = await fetch(url);
      const id = a.headers.get('x-request-id');
      assert.match(id || '', /^req_[0-9a-f]{16}$/, 'Generated ids look like req_ + 16 hex chars');
      assert.equal(await a.text(), id, 'Return the id (and set req.id)');
      const b = await fetch(url, { headers: { 'X-Request-Id': 'gateway-123' } });
      assert.equal(b.headers.get('x-request-id'), 'gateway-123', 'Propagate an incoming id');
      const c = await fetch(url, { headers: { 'X-Request-Id': '<script>alert(1)</script>' } });
      assert.notEqual(c.headers.get('x-request-id'), '<script>alert(1)</script>', 'Never trust a malformed incoming id');
    });
  });

  it('accessLog: one JSON line per request, with the right fields and no secrets', async () => {
    const lines = [];
    await withServer((req, res) => {
      req.id = 'req_test';
      mw.accessLog(req, res, { write: (l) => lines.push(l) });
      res.writeHead(req.url.startsWith('/missing') ? 404 : req.url.startsWith('/boom') ? 500 : 200);
      res.end();
    }, async (url) => {
      await fetch(`${url}/tasks?token=supersecret`, { headers: { Authorization: 'Bearer abc123' } });
      await fetch(`${url}/missing`);
      await fetch(`${url}/boom`);
      await new Promise((r) => setTimeout(r, 20));
    });
    assert.equal(lines.length, 3, 'Write exactly one line per request');
    const [a, b, c] = lines.map((l) => JSON.parse(l));
    assert.equal(a.method, 'GET');
    assert.equal(a.path, '/tasks', 'path must not include the query string');
    assert.equal(a.status, 200);
    assert.equal(a.requestId, 'req_test');
    assert.equal(a.level, 'info');
    assert.equal(typeof a.durationMs, 'number');
    assert.ok(!Number.isNaN(Date.parse(a.time)));
    assert.equal(b.level, 'warn');
    assert.equal(c.level, 'error');
    assert.ok(!lines.join('').includes('supersecret') && !lines.join('').includes('abc123'), 'Never log tokens or query strings');
  });

  it('securityHeaders: sets the five headers', async () => {
    await withServer((req, res) => { mw.securityHeaders(res); res.writeHead(200); res.end(); }, async (url) => {
      const r = await fetch(url);
      assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(r.headers.get('x-frame-options'), 'DENY');
      assert.match(r.headers.get('content-security-policy') || '', /default-src 'none'/);
      assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
      assert.match(r.headers.get('strict-transport-security') || '', /max-age=\d+/);
    });
  });

  it('health: 200 when all checks pass, 503 when one fails, throws or times out', async () => {
    const ok = mw.createHealthHandler({ checks: { db: async () => true, cache: async () => true } });
    await withServer(ok, async (url) => {
      const r = await fetch(url);
      assert.equal(r.status, 200);
      assert.deepEqual(await r.json(), { status: 'ok', checks: { db: 'ok', cache: 'ok' } });
      assert.equal(r.headers.get('cache-control'), 'no-store');
    });
    const bad = mw.createHealthHandler({
      timeoutMs: 100,
      checks: { db: async () => true, cache: async () => { throw new Error('down'); }, queue: () => new Promise((r) => setTimeout(() => r(true), 1000)), disk: async () => false },
    });
    await withServer(bad, async (url) => {
      const r = await fetch(url);
      assert.equal(r.status, 503);
      assert.deepEqual(await r.json(), { status: 'degraded', checks: { db: 'ok', cache: 'fail', queue: 'fail', disk: 'fail' } });
    });
  });
});
