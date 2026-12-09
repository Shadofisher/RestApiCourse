# Status codes and error handling

The status code is the **first thing** a client should look at. It is a machine-readable verdict on the request, and choosing the right one is one of the clearest signs of a well-designed API.

## The five families

![The five families of status codes](../course/public/diagrams/05-status-families.svg)

The first digit tells you who is responsible:

- **2xx: it worked.**
- **3xx: look elsewhere**, or you already have the latest version.
- **4xx: the client got something wrong.** Retrying the same request will fail again; fix the request.
- **5xx: the server failed.** It may work later, so retrying can make sense.

## The codes you will use 95% of the time

| Code | Name | Use it when… |
|---|---|---|
| **200** | OK | Successful GET, PUT or PATCH that returns a body |
| **201** | Created | POST created a resource. Include `Location`. |
| **202** | Accepted | Work was queued and will finish later (module 18) |
| **204** | No Content | Success with nothing to return (DELETE) |
| **304** | Not Modified | Conditional GET: your cached copy is current (module 15) |
| **400** | Bad Request | Malformed syntax: broken JSON, invalid query parameter |
| **401** | Unauthorized | Not **authenticated**: missing, invalid or expired credentials |
| **403** | Forbidden | Authenticated, but **not allowed** to do this |
| **404** | Not Found | No such resource |
| **405** | Method Not Allowed | The resource exists, the method does not. Send `Allow`. |
| **406** | Not Acceptable | Cannot produce any format listed in `Accept` |
| **409** | Conflict | Clashes with current state: duplicate, already returned… |
| **412** | Precondition Failed | `If-Match` failed (module 15) |
| **415** | Unsupported Media Type | Cannot read the body's `Content-Type` |
| **422** | Unprocessable Content | Syntax fine, **values** invalid (validation) |
| **429** | Too Many Requests | Rate limit hit. Send `Retry-After`. |
| **500** | Internal Server Error | Unexpected server bug |
| **502 / 503 / 504** | Bad Gateway / Unavailable / Gateway Timeout | Upstream failure, overload or maintenance, upstream too slow |

> **Note** "401 Unauthorized" is a historical misnomer. It really means **unauthenticated**: "I don't know who you are". 403 means "I know who you are, and the answer is no".

## Choosing the right 4xx

When a request fails, a well-built server checks things in a sensible order and stops at the first problem:

![Which 4xx?](../course/public/diagrams/05-which-4xx.svg)

> **Expert** 400 vs 422: some APIs (GitHub, the Bookshelf API, Rails) use **422** for "well-formed but semantically invalid" and **400** for "malformed". Others use 400 for both. Either is acceptable if you are **consistent** and **document it**.

## Error bodies: Problem Details (RFC 9457)

A status code says *what kind* of error happened. The body should say *exactly what* went wrong, in a format every client can parse. The IETF standard for this is **Problem Details for HTTP APIs** (RFC 9457, which replaced RFC 7807):

![Problem details](../course/public/diagrams/05-problem-details.svg)

```bash
curl -i -X POST http://localhost:4000/api/v1/books \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title": "", "author": "X", "year": "nineteen", "genre": "cookery"}'
```

```json
{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "The JSON was well-formed, but some fields failed validation.",
  "instance": "/api/v1/books",
  "requestId": "req_000031",
  "errors": [
    { "field": "title", "message": "Must be a non-empty string of at most 200 characters." },
    { "field": "year", "message": "Must be an integer between -3000 and 2026." },
    { "field": "genre", "message": "Must be one of: classic, sci-fi, fantasy, mystery, horror, non-fiction." }
  ]
}
```

Good error responses:
- use the **right status code**, never `200` with `{"error": ...}`
- use `Content-Type: application/problem+json`
- report **all** validation errors at once, not one per round trip
- say how to **fix** it ("Must be one of…")
- include a **request ID** so support can find the request in the logs
- **never** leak stack traces, SQL or internal paths (module 13)

> **Warning** The anti-pattern `HTTP 200 {"success": false, "error": "not found"}` breaks every tool that relies on status codes: client libraries, caches, monitoring dashboards, retry logic and load balancers. Don't do it.

## Reading errors as a client

Robust client code looks at the status code **first**, and only then at the body:

```js
const res = await fetch(url);
if (res.status === 404) return null;                 // expected: not found
if (res.status === 401) await refreshToken();        // re-authenticate
if (res.status === 429 || res.status >= 500) retry(); // transient: try later (module 9)
if (!res.ok) throw new Error((await res.json()).detail); // other 4xx: a bug in OUR request
```

## Hands-on mission: status code bingo 🎯

Trigger each of these status codes from the practice API. Each one teaches you a different failure. Echo-endpoint responses do not count.

| # | Status | Hint |
|---|---|---|
| 05.400 | 400 | Send broken JSON, e.g. `-d '{"title": '`, or `?limit=abc` |
| 05.401 | 401 | `POST /books` with no Authorization header |
| 05.403 | 403 | `DELETE /books/1` with an **editor** token |
| 05.404 | 404 | `GET /books/9999` |
| 05.405 | 405 | `DELETE /books` (the collection) |
| 05.409 | 409 | Create a book with `"isbn": "978-0-0000-0001-0"` (already taken by book 1) |
| 05.415 | 415 | POST a book with `-H "Content-Type: text/plain"` |
| 05.422 | 422 | POST a book with `"year": "nineteen"` |

For each one, **predict** the status before you send the request. Then read the `detail` message. The practice API explains every error.

```bash
# Example: 409 Conflict
curl -i -X POST http://localhost:4000/api/v1/books \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Copy","author":"X","year":2000,"genre":"classic","isbn":"978-0-0000-0001-0"}'
```

> **Try it** Order matters. Send a request that is wrong in **two** ways at once: no token **and** a broken body. Which error wins? (Authentication is checked before the body is parsed, so you get 401.)

## Key takeaways

- 2xx success, 3xx redirection/caching, 4xx client error, 5xx server error.
- **401 = who are you? 403 = you may not. 404 = no such thing. 405 = wrong method. 409 = conflicts with state. 422 = invalid values.**
- Error bodies should follow **RFC 9457 problem+json** and list every validation error.
- Never return 200 for an error.

Next: [Module 6: Headers and content negotiation](06-headers.md).
