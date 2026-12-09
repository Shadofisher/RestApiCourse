'use strict';
// Grader for module 18: attacks and exercises your webhook receiver.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { createPracticeApi } = require('../../practice-api/server');

const target = process.env.TRAINER_SOLUTIONS
  ? path.join(__dirname, '..', '..', 'solutions', '18-webhooks', 'receiver.js')
  : path.join(__dirname, 'receiver.js');

const SECRET = 'test-secret-0123456789';
const listen = (srv) => new Promise((r) => srv.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${srv.address().port}`)));
const close = (srv) => new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); });
const sign = (secret, id, ts, body) => crypto.createHmac('sha256', secret).update(`${id}.${ts}.${body}`).digest('hex');

describe('Module 18: secure webhook receiver', () => {
  let server; let url; const received = [];
  before(async () => {
    const { createReceiver } = require(target);
    server = createReceiver({ secret: SECRET, onEvent: (e) => received.push(e) });
    url = await listen(server);
  });
  after(() => close(server));

  async function deliver({ id = `evt_${crypto.randomBytes(4).toString('hex')}`, ts = Math.floor(Date.now() / 1000), event = { type: 'ping', data: { n: 1 } }, secret = SECRET, body, headers } = {}) {
    const raw = body ?? JSON.stringify({ id, ...event });
    const h = headers ?? { 'Content-Type': 'application/json', 'Webhook-Id': id, 'Webhook-Timestamp': String(ts), 'Webhook-Signature': `v1=${sign(secret, id, ts, raw)}` };
    const r = await fetch(`${url}/webhooks`, { method: 'POST', headers: h, body: raw });
    return { status: r.status, body: await r.text(), id };
  }
  const settle = () => new Promise((r) => setTimeout(r, 30));

  it('accepts a correctly signed event with 204 and processes it', async () => {
    const r = await deliver({ event: { type: 'book.created', data: { book: { id: 99 } } } });
    assert.equal(r.status, 204, 'Valid deliveries get 204 No Content');
    await settle();
    assert.ok(received.some((e) => e.type === 'book.created'), 'onEvent(event) must be called with the parsed event');
  });

  it('rejects a wrong signature with 401 and does not process it', async () => {
    const before = received.length;
    const r = await deliver({ secret: 'attacker-guess-0000000' });
    assert.equal(r.status, 401);
    await settle();
    assert.equal(received.length, before);
  });

  it('rejects a body that was tampered with after signing (401)', async () => {
    const id = 'evt_tamper';
    const ts = Math.floor(Date.now() / 1000);
    const original = JSON.stringify({ id, type: 'payment', data: { amount: 10 } });
    const tampered = JSON.stringify({ id, type: 'payment', data: { amount: 10000 } });
    const r = await deliver({ headers: { 'Content-Type': 'application/json', 'Webhook-Id': id, 'Webhook-Timestamp': String(ts), 'Webhook-Signature': `v1=${sign(SECRET, id, ts, original)}` }, body: tampered });
    assert.equal(r.status, 401);
  });

  it('rejects old timestamps (replay attack) with 401', async () => {
    const r = await deliver({ ts: Math.floor(Date.now() / 1000) - 3600 });
    assert.equal(r.status, 401, 'A correctly signed but 1-hour-old delivery must be rejected');
  });

  it('rejects missing headers with 400', async () => {
    const r = await deliver({ headers: { 'Content-Type': 'application/json' } });
    assert.equal(r.status, 400);
  });

  it('handles a garbage signature format without crashing (401, not 500)', async () => {
    const id = 'evt_garbage';
    const ts = Math.floor(Date.now() / 1000);
    const r = await deliver({ headers: { 'Content-Type': 'application/json', 'Webhook-Id': id, 'Webhook-Timestamp': String(ts), 'Webhook-Signature': 'v1=abc' }, body: '{}' });
    assert.equal(r.status, 401);
  });

  it('deduplicates retries by event id: 200 {"duplicate":true} and processed only once', async () => {
    const id = 'evt_retry_me';
    const ts = Math.floor(Date.now() / 1000);
    const first = await deliver({ id, ts, event: { type: 'book.updated', data: { marker: 'dedupe' } } });
    assert.equal(first.status, 204);
    const second = await deliver({ id, ts, event: { type: 'book.updated', data: { marker: 'dedupe' } } });
    assert.equal(second.status, 200);
    assert.deepEqual(JSON.parse(second.body), { duplicate: true });
    await settle();
    assert.equal(received.filter((e) => e.data && e.data.marker === 'dedupe').length, 1, 'Process each event id only once');
  });

  it('only POST is allowed on /webhooks (405 + Allow)', async () => {
    const r = await fetch(`${url}/webhooks`);
    assert.equal(r.status, 405);
    assert.match(r.headers.get('allow') || '', /POST/);
  });

  it('works end-to-end with real deliveries from the Bookshelf API', async () => {
    const api = createPracticeApi({ quiet: true });
    const apiUrl = await listen(api);
    try {
      const tok = await (await fetch(`${apiUrl}/api/v1/auth/token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'editor', password: 'editor123' }) })).json();
      const auth = { Authorization: `Bearer ${tok.access_token}`, 'Content-Type': 'application/json' };
      const wh = await (await fetch(`${apiUrl}/api/v1/webhooks`, { method: 'POST', headers: auth, body: JSON.stringify({ url: `${url}/webhooks`, events: ['book.created'], secret: SECRET }) })).json();
      await fetch(`${apiUrl}/api/v1/books`, { method: 'POST', headers: auth, body: JSON.stringify({ title: 'Webhook Book', author: 'A', year: 2020, genre: 'mystery' }) });
      for (let i = 0; i < 40 && !received.some((e) => e.data?.book?.title === 'Webhook Book'); i++) await new Promise((r) => setTimeout(r, 50));
      assert.ok(received.some((e) => e.type === 'book.created' && e.data.book.title === 'Webhook Book'), 'A real signed delivery from the API should be accepted and processed');
      const deliveries = await (await fetch(`${apiUrl}/api/v1/webhooks/${wh.id}/deliveries`, { headers: auth })).json();
      assert.ok(deliveries.data.some((d) => d.status === 204), 'The API recorded a 204 from your receiver');
    } finally {
      await close(api);
    }
  });
});
