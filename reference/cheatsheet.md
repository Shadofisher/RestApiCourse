# REST API cheat sheet

## HTTP methods

| Method | Purpose | Body | Safe | Idempotent | Typical success |
|---|---|---|:-:|:-:|---|
| `GET` | Read | no | ✔ | ✔ | 200 |
| `HEAD` | Read headers only | no | ✔ | ✔ | 200 |
| `OPTIONS` | Which methods / CORS preflight | no | ✔ | ✔ | 204 + `Allow` |
| `POST` | Create / action | yes | ✘ | ✘ | 201 + `Location`, 202 |
| `PUT` | Replace entirely | yes | ✘ | ✔ | 200 / 204 |
| `PATCH` | Partial update | yes | ✘ | usually | 200 / 204 |
| `DELETE` | Remove | rarely | ✘ | ✔ | 204 |

## Status codes

| Code | Name | When |
|---|---|---|
| 200 | OK | Success with a body |
| 201 | Created | POST created a resource → include `Location` |
| 202 | Accepted | Queued for async processing → `Location` of the job |
| 204 | No Content | Success, no body (DELETE) |
| 301 / 308 | Moved Permanently | Resource has a new URL |
| 303 | See Other | Go GET this other URL (e.g. a finished job's result) |
| 304 | Not Modified | `If-None-Match` matched; use your cache |
| 400 | Bad Request | Malformed syntax / invalid parameter |
| 401 | Unauthorized | **Not authenticated** → `WWW-Authenticate` |
| 403 | Forbidden | Authenticated but **not allowed** |
| 404 | Not Found | No such resource |
| 405 | Method Not Allowed | Path exists, method doesn't → `Allow` |
| 406 | Not Acceptable | Can't produce what `Accept` asks for |
| 409 | Conflict | Clashes with current state (duplicate, wrong state) |
| 410 | Gone | Permanently removed (sunset API) |
| 412 | Precondition Failed | `If-Match` didn't match |
| 413 | Content Too Large | Body too big |
| 415 | Unsupported Media Type | Can't read the body's `Content-Type` |
| 422 | Unprocessable Content | Valid syntax, invalid values |
| 429 | Too Many Requests | Rate limited → `Retry-After` |
| 500 | Internal Server Error | Server bug |
| 502 | Bad Gateway | Upstream service failed |
| 503 | Service Unavailable | Overloaded / maintenance → `Retry-After` |
| 504 | Gateway Timeout | Upstream too slow |

## Headers

| Header | Dir | Purpose |
|---|---|---|
| `Accept` | req | Formats I want back |
| `Content-Type` | both | Format of this body |
| `Authorization` | req | `Bearer <token>` / `Basic <b64>` |
| `WWW-Authenticate` | res | How to authenticate (with 401) |
| `Location` | res | URL of the created resource / job |
| `ETag` | res | Version fingerprint |
| `If-None-Match` | req | Conditional GET → 304 |
| `If-Match` | req | Conditional update → 412 |
| `Cache-Control` | both | `no-store`, `no-cache`, `max-age=60`, `private`, `public` |
| `Link` | res | `<url>; rel="next"`, `rel="successor-version"` |
| `Allow` | res | Supported methods |
| `Retry-After` | res | Seconds to wait (429, 503, 202) |
| `X-RateLimit-Limit / -Remaining / -Reset` | res | Rate-limit status |
| `Idempotency-Key` | req | Safe POST retries |
| `X-Request-Id` | both | Correlation ID |
| `Deprecation` / `Sunset` | res | API lifecycle |
| `Access-Control-Allow-*` | res | CORS permissions |

## URI design

```text
GET    /books                    list (filter ?genre=, sort ?sort=-year, page ?page=&limit=)
POST   /books                    create
GET    /books/{id}               read
PUT    /books/{id}               replace
PATCH  /books/{id}               update fields
DELETE /books/{id}               delete
GET    /books/{id}/reviews       nested collection
POST   /loans/{id}/return        action sub-resource (non-CRUD verb)
```

✔ plural nouns · lowercase · hyphens · nest one level · the method is the verb
✘ `/getBooks` · `/books/delete/3` · `?action=` · 200 with `{"error": …}`

## curl

```bash
curl URL                                  # GET, body only
curl -i URL                               # + status & response headers
curl -v URL                               # everything (request + response)
curl -I URL                               # HEAD
curl -X POST URL -H "Content-Type: application/json" -d '{"a":1}'
curl URL -H "Authorization: Bearer $TOKEN"
curl -s -o /dev/null -w "%{http_code}\n" URL   # status code only
curl "URL?a=1&b=2"                        # quote URLs with &
```

## JavaScript fetch

```js
const res = await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify(data),
  signal: AbortSignal.timeout(5000),
});
if (!res.ok) throw new Error(`HTTP ${res.status}`);   // fetch does NOT throw on 4xx/5xx!
const json = await res.json();
```

## Problem details (RFC 9457)

```json
{ "type": "about:blank", "title": "Unprocessable Content", "status": 422,
  "detail": "Some fields failed validation.", "instance": "/books",
  "errors": [{ "field": "year", "message": "Must be an integer." }] }
```

## Practice API accounts

| User | Password | Role |
|---|---|---|
| reader | reader123 | read, review |
| editor | editor123 | + create/update books, webhooks |
| admin | admin123 | + delete |
