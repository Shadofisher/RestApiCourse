# Consuming APIs from code

curl and the Playground are for exploring. Real applications call APIs **from code**. In this module you write a small, reusable **client library** for the Bookshelf API, the same way professional SDKs are built.

## fetch() in 60 seconds

Node 18+ and every browser have `fetch()` built in:

```js
const res = await fetch('http://localhost:4000/api/v1/books/3', {
  method: 'GET',                                 // default
  headers: { Accept: 'application/json' },
});
console.log(res.status);                         // 200
console.log(res.headers.get('etag'));            // "4b3e..."
const book = await res.json();                   // parse the body as JSON
console.log(book.title);                         // Dune
```

Sending JSON:

```js
const res = await fetch('http://localhost:4000/api/v1/books', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify({ title: 'Kindred', author: 'Octavia E. Butler', year: 1979, genre: 'sci-fi' }),
});
```

> **Warning** **The #1 bug in API client code:** `fetch()` only rejects on **network** failures. A 404 or a 500 is a perfectly "successful" fetch. **You must check `res.ok` (status 200–299) or `res.status` yourself.**

```js
const res = await fetch(url);
if (!res.ok) throw new Error(`HTTP ${res.status}`);   // never skip this
```

## Why build a client library?

![Layers of an API client](../course/public/diagrams/09-client-layers.svg)

Scattering `fetch()` calls across an app means the base URL, auth headers, error handling, pagination and retries all get duplicated, inconsistently. A thin client layer gives you:

- **One place** for the base URL (from configuration), auth and headers
- **Typed errors**: an `ApiError` with `status` and the parsed problem body
- **Domain-level functions**: `getBook(3)`, `listAllBooks({ genre })`
- **Resilience**: retries with backoff, timeouts
- **Testability**: point it at a test server through configuration

> **Real world** This is exactly how the official SDKs for Stripe, GitHub (Octokit) and AWS are structured, just much bigger.

## Pagination in code: follow the links

```js
async function listAll(url) {
  const all = [];
  while (url) {
    const page = await (await fetch(url)).json();
    all.push(...page.data);
    url = page.links.next ? ORIGIN + page.links.next : null;   // stop when next is null
  }
  return all;
}
```

## Resilience: retries with backoff

Networks and servers fail **transiently**: a deploy is in progress, a rate limit was hit, a connection dropped. A good client **retries the right failures, the right way**:

![Retries with exponential backoff](../course/public/diagrams/09-retry-backoff.svg)

| Retry? | Status / error | Reason |
|---|---|---|
| ✔ | network error, timeout | Transient, if the request is idempotent |
| ✔ | **429** Too Many Requests | Wait for `Retry-After` |
| ✔ | **503** Service Unavailable, **502**, **504** | Usually transient |
| ✘ | **400, 401, 403, 404, 409, 422** | Retrying the same request will fail the same way |
| ✘ | POST without an idempotency key | Might create duplicates (module 15) |

Rules for retrying well:
1. **Respect `Retry-After`** when the server sends it.
2. Otherwise use **exponential backoff**: 0.5s, 1s, 2s, 4s…
3. Add **jitter** (a little randomness) so a thousand clients do not retry at the same millisecond (the "thundering herd").
4. **Cap** the number of attempts and the maximum delay.

## Concurrency control from code

Module 15 covers ETags in depth. Here is the client side of the pattern:

```js
const current = await fetch(`${BASE}/books/5`);
const etag = current.headers.get('etag');
await fetch(`${BASE}/books/5`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json', 'If-Match': etag, Authorization: `Bearer ${token}` },
  body: JSON.stringify({ available: false }),
});  // 412 if someone changed it in between: fetch again, re-apply, retry
```

## Configuration and secrets

```js
const BASE = process.env.BOOKSHELF_URL || 'http://localhost:4000';   // per environment
const KEY = process.env.BOOKSHELF_API_KEY;                            // NEVER hard-code secrets
```

> **Warning** Never commit API keys to git. Use environment variables or a secret manager, and add `.env` files to `.gitignore`. Leaked keys are scraped from public repositories within minutes.

## Your project: the Bookshelf client library

Open **`exercises/09-client/client.js`** in your editor. Implement six functions:

| Function | Requirement |
|---|---|
| `getToken(username, password)` | Returns the access token string; throws `ApiError` (401) on a bad password |
| `getBook(id)` | Returns the book, or `null` on 404 |
| `listAllBooks(filters)` | Follows `links.next` across **all** pages; passes filters as query parameters |
| `createBook(token, book)` | Returns `{ book, location }`; throws `ApiError` with `.problem` on 4xx |
| `updateBookSafely(token, id, changes)` | GET for the ETag → PATCH with `If-Match` → on 412, retry once |
| `fetchWithRetry(url, options, { retries, baseDelayMs })` | Retries 429/503/network errors, honouring `Retry-After`; never retries a 404 |

### Suggested approach

1. Write a private helper `request(method, path, { token, body, headers })` that builds the headers, calls `fetch`, parses the body, and throws `ApiError` when `!res.ok`. Most functions then become two or three lines.
2. Implement `getToken` and `getBook` first. Run the file directly to try them out:

```bash
node exercises/09-client/client.js
```

3. Then `listAllBooks`, `createBook`, `updateBookSafely`, and finally `fetchWithRetry`. Test it against `/api/v1/flaky`, which fails twice with 503 and `Retry-After: 1`, then succeeds.

### Grade it

```bash
npm run check -- 09
```

(Or press **Check my work** on the Practice tab.) The tests start their **own private copy** of the practice API, so your data does not matter.

<details>
<summary>💡 Hint: the request helper</summary>

```js
async function request(method, path, { token, body, headers = {} } = {}) {
  const h = { Accept: 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const res = await fetch(path.startsWith('http') ? path : base() + path,
    { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data);
  return { res, data };
}
```

</details>

<details>
<summary>💡 Hint: the retry loop</summary>

Loop `attempt = 0..retries`. Wrap `fetch` in try/catch for network errors. If the status is not 429/503, **return** immediately. Otherwise read `Retry-After` (seconds), sleep that long (or `baseDelayMs * 2 ** attempt`), and loop.

</details>

## Key takeaways

- `fetch` does not throw on HTTP errors: **always check `res.ok`**.
- Wrap APIs in a small client: base URL, auth, errors, pagination and retries live in one place.
- Retry only transient failures, honour `Retry-After`, and use exponential backoff with jitter.
- Configuration and secrets come from the environment, never from source code.

Next: [Module 10: Using endpoints in your own applications](10-using-endpoints-in-apps.md).
