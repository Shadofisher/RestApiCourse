# Caching, concurrency and idempotency

Three problems every serious API faces:

1. **Caching**: how do clients avoid downloading the same data again and again?
2. **Concurrency**: what happens when two people edit the same thing at the same time?
3. **Idempotency**: how do clients safely retry a POST that might already have worked?

HTTP has elegant, standard answers to all three. You will use them on the practice API, then add them to your Tasks API (level 6).

## ETags: version fingerprints

An **ETag** (entity tag) is an opaque identifier for one specific **version** of a resource's representation. When the resource changes, its ETag changes. Servers usually compute it as a hash of the representation.

```http
HTTP/1.1 200 OK
ETag: "a41f09c2e1b7d3f0"
```

## Caching with conditional GET

![Conditional GET with ETag](../course/public/diagrams/15-etag-caching.svg)

The client keeps the body **and** the ETag. Next time it asks **conditionally**:

```http
GET /api/v1/books/3
If-None-Match: "a41f09c2e1b7d3f0"
```

- Unchanged → **304 Not Modified**, with **no body**. You saved the bandwidth.
- Changed → **200** with the new body and the new ETag.

`Last-Modified` with `If-Modified-Since` is an older, date-based version of the same idea.

### Cache-Control

![Cache-Control cheat sheet](../course/public/diagrams/15-cache-control.svg)

> **Warning** `no-cache` does **not** mean "don't cache". It means "cache, but revalidate before every use". For sensitive data (tokens, personal data) use **`no-store`**. The Bookshelf `/auth/token` endpoint sends `Cache-Control: no-store`.

> **Real world** CDNs (Cloudflare, Fastly, CloudFront) and browsers obey these headers. A correct `Cache-Control: public, max-age=60` on a popular read endpoint can absorb most of your traffic before it reaches your servers.

## Concurrency: the lost update problem

![The lost update problem](../course/public/diagrams/15-lost-update.svg)

Without protection, the **last writer wins**: Alice silently overwrites Bob's change, and nobody notices. The HTTP solution is **optimistic concurrency control**:

1. GET the resource and remember its ETag.
2. Send the update with **`If-Match: "<etag>"`**.
3. The server applies it **only if** the current ETag still matches. Otherwise it answers **412 Precondition Failed**.
4. On a 412, the client re-fetches, re-applies its change (or asks the user), and retries.

"Optimistic" means we assume conflicts are rare, so we don't lock anything; we just detect conflicts when they do happen.

## Idempotency keys: safe retries for POST

POST is not idempotent. If a "create payment" request times out, did the payment happen? Retry, and you might charge the customer twice. **Idempotency keys** solve this:

![Idempotency-Key](../course/public/diagrams/15-idempotency-key.svg)

1. The client generates a unique key per **logical operation** (a UUID: `crypto.randomUUID()`) and sends it as `Idempotency-Key`.
2. The server stores the response the first time it sees the key.
3. A retry with the same key gets the **stored response replayed**. Nothing is created twice.
4. The same key with a **different body** is a client bug: reject it (422 or 409).

> **Real world** Stripe, Adyen, PayPal and many fintech APIs require or support `Idempotency-Key`. The IETF is standardising the header (draft "The Idempotency-Key HTTP Header Field").

## Hands-on missions (practice API)

Get an editor token first: `TOKEN=$(node trainer.js token editor)`

### Mission 15.1: conditional GET → 304

```bash
curl -i http://localhost:4000/api/v1/books/3
# copy the ETag value, including its quotes
curl -i http://localhost:4000/api/v1/books/3 -H 'If-None-Match: "PASTE-ETAG-HERE"'
```

### Mission 15.2: lost-update protection → 412

```bash
curl -i -X PATCH http://localhost:4000/api/v1/books/3 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -H 'If-Match: "this-is-stale"' -d '{"available": false}'
```

### Mission 15.3: a safe update with the current ETag → 200

Use the real ETag from a fresh GET in `If-Match`. The update succeeds and the response carries a **new** ETag.

> **Tip** In the Playground, after a GET, click **Add If-Match** under the response. It copies the ETag into your headers for you.

### Mission 15.4: an idempotent create

Send the **same** POST twice with the same key:

```bash
for i in 1 2; do
  curl -i -X POST http://localhost:4000/api/v1/books \
    -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
    -H "Idempotency-Key: my-unique-key-001" \
    -d '{"title":"Idempotent Book","author":"Me","year":2026,"genre":"mystery"}'
done
```

The second response has `Idempotent-Replayed: true` and the **same id**. Check `GET /api/v1/books?q=idempotent`: there is exactly one book.

## Code project: Tasks API level 6

| Requirement | Detail |
|---|---|
| `GET /tasks/{id}` sends `ETag` | A quoted string that changes whenever the task changes |
| `If-None-Match` matching → **304** | No body |
| `PUT`/`PATCH`/`DELETE` with a non-matching `If-Match` → **412** | Nothing changes |
| A matching `If-Match` | Proceeds normally |
| `POST /tasks` with `Idempotency-Key` | The first call creates; repeats replay the same status and body with `Idempotent-Replayed: true`; the same key with a different body → **422** |

```bash
npm run check -- 15
```

<details>
<summary>💡 Hint: computing an ETag</summary>

```js
const etagOf = (task) => `"${crypto.createHash('sha1').update(JSON.stringify(task)).digest('hex').slice(0, 16)}"`;
```

Any change to any field (including `updatedAt`) changes the hash.

</details>

<details>
<summary>💡 Hint: storing idempotent responses</summary>

Keep a `Map` from key to `{ bodyHash, status, body, headers }`. Hash `req.rawBody` (the starter keeps it for you) with sha256 to compare bodies. Store a **copy** of the body, so that later changes to the task do not alter the replay.

</details>

## Key takeaways

- **ETags** identify versions. `If-None-Match` → 304 saves bandwidth; `If-Match` → 412 prevents lost updates.
- `no-cache` means revalidate; `no-store` means never store.
- **Idempotency keys** make POST safely retryable: store, then replay.

Next: [Module 16: API design and OpenAPI](16-design-and-openapi.md).
