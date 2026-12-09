# Headers and content negotiation

Headers are the **metadata** of HTTP. They negotiate formats, carry credentials, control caching, trace requests, enforce security and much more. A large part of "advanced" API work is really about headers.

## Request headers vs response headers

| Direction | Examples |
|---|---|
| **Request** (client → server) | `Accept`, `Content-Type`, `Authorization`, `If-None-Match`, `User-Agent`, `Idempotency-Key` |
| **Response** (server → client) | `Content-Type`, `Location`, `ETag`, `Cache-Control`, `Retry-After`, `Allow`, `Link` |
| **Both** | `Content-Type`, `Content-Length`, `Cache-Control` |

Header **names are case-insensitive** (`content-type` = `Content-Type`). Values often are not.

## Content negotiation

A resource can have several **representations**. The client states its preferences with `Accept`. The server picks one and says which with `Content-Type`.

![Content negotiation](../course/public/diagrams/06-content-negotiation.svg)

### Media types

A media type (also called a MIME type) has the form `type/subtype` with optional parameters:

| Media type | Meaning |
|---|---|
| `application/json` | JSON |
| `application/problem+json` | A JSON error document (RFC 9457) |
| `application/merge-patch+json` | A JSON merge patch (RFC 7396) |
| `text/csv` | Comma-separated values |
| `text/html; charset=utf-8` | HTML in UTF-8 |
| `multipart/form-data` | File uploads |
| `application/octet-stream` | Raw bytes |

### Quality values

`Accept` can list several types with **preferences** (`q` from 0 to 1, default 1):

```http
Accept: text/csv;q=0.9, application/json;q=1.0
```

The server returns JSON because the client weighted it higher. `*/*` means "anything".

### Content-Type vs Accept

| Header | Describes | Error if unsupported |
|---|---|---|
| `Content-Type` on a **request** | The body **I am sending** | **415** Unsupported Media Type |
| `Accept` on a **request** | What **I want back** | **406** Not Acceptable |
| `Content-Type` on a **response** | The body **I am returning** | (none) |

## HEAD and OPTIONS

- **HEAD** is identical to GET, but the response has **no body**. Use it to check that a resource exists, or to read its size, ETag or Last-Modified cheaply.
- **OPTIONS** asks "what can I do here?". The response's **`Allow`** header lists the supported methods. Browsers also use OPTIONS for CORS preflights.

```bash
curl -I http://localhost:4000/api/v1/books/3          # -I sends HEAD
curl -i -X OPTIONS http://localhost:4000/api/v1/books
```

## CORS: why browsers sometimes block API calls

Browsers enforce the **same-origin policy**: JavaScript on `http://localhost:3000` may not read responses from `http://localhost:4000` unless that server allows it. The mechanism is **CORS** (Cross-Origin Resource Sharing):

![CORS preflight](../course/public/diagrams/06-cors.svg)

Things to remember:
- CORS is enforced by **browsers only**. curl, Postman and servers ignore it. "It works in curl but not in my web page" is the classic CORS symptom.
- The **server** grants permission with `Access-Control-Allow-*` headers. The client cannot fix CORS by itself.
- The Playground works because the practice API sends `Access-Control-Allow-Origin: *`.
- In module 10 you will avoid CORS entirely with a backend-for-frontend.

## Other headers worth knowing

| Header | Purpose |
|---|---|
| `X-Request-Id` | **Correlation ID**: quote it in a bug report and the API team can find that exact request in their logs |
| `Location` | Where a created resource (201) or a job (202) lives |
| `Link` | Related URLs: pagination (`rel="next"`), successor versions… |
| `Retry-After` | Seconds (or a date) to wait before trying again (429, 503) |
| `WWW-Authenticate` | Sent with 401: **how** to authenticate |
| `Cache-Control`, `ETag`, `Last-Modified` | Caching (module 15) |
| `Deprecation`, `Sunset` | API lifecycle (module 17) |
| `User-Agent` | Identifies the client software. Good API citizens set a meaningful one, e.g. `MyApp/1.2 (ops@example.com)`. |

> **Tip** In the Playground, open the response's **Explain headers** tab. It explains each notable header the server sent.

## Hands-on missions

### Mission 06.1: ask for CSV

```bash
curl -i http://localhost:4000/api/v1/books -H "Accept: text/csv"
```

Same resource, different representation. Check the response's `Content-Type`.

### Mission 06.2: ask for something impossible (406)

```bash
curl -i http://localhost:4000/api/v1/books -H "Accept: application/xml"
```

### Mission 06.3: HEAD

```bash
curl -I http://localhost:4000/api/v1/books/3
```

Headers only. Compare the `Content-Length` with what a GET returns.

### Mission 06.4: discover methods with OPTIONS

```bash
curl -i -X OPTIONS http://localhost:4000/api/v1/books
```

Read the `Allow` header. Now try OPTIONS on `/api/v1/books/3`. Which methods appear there?

### Mission 06.5: identify yourself with User-Agent

```bash
curl -i http://localhost:4000/api/v1/echo -A "trainee-client/1.0"
```

`-A` sets the `User-Agent`. Browsers do not let JavaScript change `User-Agent`, so use curl for this mission.

> **Try it** Find the `X-Request-Id` on any response. Then look for the same id in the terminal where `npm start` runs, or on the **Live requests** page. That is correlation in action.

## Key takeaways

- `Accept` → what I want; `Content-Type` → what this body is. The mismatch errors are 406 and 415.
- **HEAD** = GET without a body. **OPTIONS** + `Allow` = which methods exist.
- **CORS** is a browser rule, granted by the server.
- Correlation IDs (`X-Request-Id`) make debugging distributed systems possible.

🎉 **That completes Level 1: Foundations!** Next comes [Module 7: Querying collections](07-querying.md).
