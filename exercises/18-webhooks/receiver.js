'use strict';
/**
 * ============================================================================
 *  MODULE 18 PROJECT: a secure webhook receiver
 * ============================================================================
 *  The Bookshelf API can POST events (book.created, ping...) to a URL you register.
 *  Your public webhook URL can be called by ANYONE, so you must prove each
 *  delivery is genuine before you trust it.
 *
 *  Every delivery carries these headers:
 *    Webhook-Id:         evt_3f9a...          unique per event (same on retries!)
 *    Webhook-Timestamp:  1765432100           Unix seconds when it was signed
 *    Webhook-Signature:  v1=<hex>             HMAC-SHA256(secret, `${id}.${timestamp}.${rawBody}`)
 *
 *  Your receiver must:
 *    POST /webhooks
 *      - missing any of the three headers         -> 400
 *      - timestamp not within ±toleranceSec of now -> 401 (replay protection)
 *      - signature does not match                 -> 401 (constant-time comparison!)
 *      - body is not valid JSON                   -> 400
 *      - an event id seen before (a retry)        -> 200 {"duplicate": true}, do NOT process again
 *      - otherwise                                -> respond 204 FAST, then call onEvent(event)
 *    other methods on /webhooks -> 405 with Allow: POST;  other paths -> 404
 *
 *  Grade:  npm run check -- 18
 *  Run:    npm run receiver   (listens on http://localhost:5050/webhooks)
 *          then register it with the Bookshelf API (see the lesson) and watch events arrive.
 * ============================================================================
 */
const http = require('node:http');
const crypto = require('node:crypto');

function createReceiver({ secret, onEvent = () => {}, toleranceSec = 300, now = () => Date.now() } = {}) {
  if (!secret) throw new Error('A webhook secret is required');
  const seen = new Set();   // event ids already processed
  const events = [];        // received events (shown at GET /events)

  /**
   * TODO 1: return true if signatureHeader contains a valid "v1=<hex>" signature.
   *   expected = HMAC-SHA256 with `secret` over `${id}.${timestamp}.${rawBody}`, hex encoded
   *   crypto.createHmac('sha256', secret).update(...).digest('hex')
   *   Compare with crypto.timingSafeEqual on Buffers of EQUAL length (check the length first,
   *   because timingSafeEqual throws when lengths differ).
   */
  function verify(id, timestamp, rawBody, signatureHeader) {
    return false;
  }

  return http.createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, data === undefined ? {} : { 'Content-Type': 'application/json' });
      res.end(data === undefined ? '' : JSON.stringify(data));
    };
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/events' && req.method === 'GET') return send(200, { data: events });
    if (url.pathname !== '/webhooks') return send(404, { error: 'Not found' });
    // TODO 2: only POST is allowed here -> otherwise 405 with an Allow: POST header

    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8'); // sign/verify the RAW text, never re-serialised JSON

    // TODO 3: read the three Webhook-* headers (Node lowercases header names: req.headers['webhook-id'])
    //         missing -> 400
    // TODO 4: timestamp check: |now()/1000 - timestamp| > toleranceSec -> 401
    // TODO 5: if (!verify(...)) -> 401
    // TODO 6: parse JSON (invalid -> 400)
    // TODO 7: duplicate id -> 200 { duplicate: true }; otherwise remember the id, store the event,
    //         respond 204, and THEN call onEvent(event) (e.g. in setImmediate) so the sender is not kept waiting.

    send(501, { error: 'Receiver not implemented yet' });
  });
}

module.exports = { createReceiver };

if (require.main === module) {
  const port = Number(process.env.RECEIVER_PORT || 5050);
  const secret = process.env.WEBHOOK_SECRET || 'my-very-secret-key-123';
  createReceiver({ secret, onEvent: (e) => console.log(`📨 ${e.type}`, JSON.stringify(e.data)) })
    .listen(port, () => {
      console.log(`Webhook receiver on http://localhost:${port}/webhooks`);
      console.log(`Secret: ${secret}  (register the webhook with this same secret)`);
    });
}
