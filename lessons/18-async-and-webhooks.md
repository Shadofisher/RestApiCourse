# Async operations and webhooks

Not everything finishes in 100 milliseconds. Generating a report, transcoding a video or running a payroll can take minutes. And sometimes **you** want to be told when something happens, instead of asking over and over. This module covers both directions.

## Long-running operations: 202 Accepted

Holding an HTTP connection open for minutes is fragile: proxies time out, mobile networks drop, and servers run out of workers. Instead:

![202 Accepted with a job resource](../course/public/diagrams/18-async-job.svg)

1. The client starts the work: `POST /exports`.
2. The server **queues** it and answers immediately: **`202 Accepted`**, `Location: /jobs/job_1`, `Retry-After: 1`.
3. The client **polls** the job resource, waiting `Retry-After` seconds between polls.
4. When `status` is `completed`, the job links to the **result**.

| Job status | Meaning |
|---|---|
| `pending` | queued, not started |
| `running` | in progress (often with `progress` from 0 to 100) |
| `completed` | done; follow `links.result` |
| `failed` | done, with an error description |

> **Real world** AWS, Azure ("Long Running Operations"), Google Cloud and many export or reporting APIs use this exact pattern. A variant returns **`303 See Other`** pointing to the result once the job finishes.

## Webhooks: don't call us, we'll call you

Polling "anything new?" every minute is wasteful, and it is never quite real-time. **Webhooks** reverse the direction: you register a URL, and the provider **POSTs an event** to it when something happens.

![Webhooks](../course/public/diagrams/18-webhooks.svg)

> **Real world** Stripe (`payment_intent.succeeded`), GitHub (`push`, `pull_request`), Shopify (`orders/create`), Twilio (incoming SMS), Slack: webhooks are everywhere.

### Webhook security: signatures

Your webhook URL is **public**, so anyone could POST a fake "payment succeeded" event to it. Providers therefore **sign** every delivery with a secret that only you and they know:

![How webhook signatures work](../course/public/diagrams/18-hmac.svg)

The Bookshelf API signs deliveries like this (the same idea as Stripe and the Standard Webhooks specification):

| Header | Example |
|---|---|
| `Webhook-Id` | `evt_3f9a2c71b0d84e55`: unique per event, and **identical on retries** |
| `Webhook-Timestamp` | `1765432100` (Unix seconds) |
| `Webhook-Signature` | `v1=` + hex(HMAC-SHA256(secret, `id + "." + timestamp + "." + rawBody`)) |

Your receiver must:
1. **Recompute** the signature and compare in **constant time**. Mismatch → 401.
2. **Reject old timestamps** (more than 5 minutes) → 401. This stops **replay attacks** with a captured valid request.
3. Verify against the **raw body bytes**. Parsing and re-serialising JSON can change whitespace or key order, which breaks the signature.

### Webhook reliability

- Delivery is **at least once**: a timeout or non-2xx response makes the provider **retry**. So your receiver must be **idempotent**: remember processed event ids and ignore duplicates.
- **Respond fast** (2xx within a few seconds) and do the heavy work **afterwards**, typically by putting the event on a queue.
- Events can arrive **out of order**. Use timestamps or versions, or re-fetch the resource via the API to get its current state.

## Hands-on missions (practice API)

`TOKEN=$(node trainer.js token editor)`

### Mission 18.1: start an export (202)

```bash
curl -i -X POST http://localhost:4000/api/v1/exports \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"format": "csv", "genre": "sci-fi"}'
```

Note the `202`, the `Location` and the `Retry-After`.

### Mission 18.2: poll the job

```bash
curl -i http://localhost:4000/api/v1/jobs/job_1
```

Repeat every second or so. Watch `status` move from `pending` to `running` to `completed`, and `progress` climb.

### Mission 18.3: download the result

```bash
curl -i http://localhost:4000/api/v1/exports/job_1
```

What happens if you request it *before* it is ready? (409 Conflict: "not ready yet".)

### Mission 18.4: register a webhook

First, complete the code project below so you have a receiver, and start it in its own terminal:

```bash
npm run receiver
```

Then register it with the Bookshelf API. Use the **same secret** your receiver uses:

```bash
curl -i -X POST http://localhost:4000/api/v1/webhooks \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"url": "http://localhost:5050/webhooks", "events": ["book.created", "book.updated"], "secret": "my-very-secret-key-123"}'
```

### Mission 18.5: receive a signed delivery

```bash
curl -i -X POST http://localhost:4000/api/v1/webhooks/wh_1/test -H "Authorization: Bearer $TOKEN"
```

Watch the receiver's terminal print `📨 ping`. Then create or update a book and watch `book.created` / `book.updated` arrive. Check the delivery log:

```bash
curl http://localhost:4000/api/v1/webhooks/wh_1/deliveries -H "Authorization: Bearer $TOKEN"
```

> **Try it** Stop your receiver and create a book. Look at the deliveries: you will see failed attempts and retries (1s, 2s later). Restart the receiver quickly enough and you may catch a retry. That is at-least-once delivery in action.

## Code project: a secure webhook receiver

Open `exercises/18-webhooks/receiver.js` and implement the TODOs:

| Request | Response |
|---|---|
| missing `Webhook-Id`/`-Timestamp`/`-Signature` | 400 |
| timestamp outside ±5 minutes | 401 |
| bad signature (constant-time compare!) | 401 |
| invalid JSON | 400 |
| an event id already processed | 200 `{"duplicate": true}`, not processed again |
| valid | **204** immediately, then `onEvent(event)` |
| non-POST on `/webhooks` | 405 + `Allow: POST` |

```bash
npm run check -- 18
```

The grader attacks your receiver with forged signatures, a tampered body, a replayed old request and duplicates. Then it registers your receiver with a real Bookshelf API and checks an end-to-end delivery.

<details>
<summary>💡 Hint: verifying the signature</summary>

```js
const expected = crypto.createHmac('sha256', secret).update(`${id}.${timestamp}.${rawBody}`).digest('hex');
const provided = String(header).replace(/^v1=/, '');
const a = Buffer.from(expected, 'hex'), b = Buffer.from(provided, 'hex');
return a.length === b.length && crypto.timingSafeEqual(a, b);
```

</details>

## Key takeaways

- Long work → **202 Accepted + a job resource**; clients poll, respecting `Retry-After`.
- Webhooks push events to you, but **verify HMAC signatures**, **reject stale timestamps**, and use the **raw body**.
- Deliveries are **at least once**: deduplicate by event id, respond fast, and process asynchronously.

Next: [Module 19: Production readiness](19-production.md).
