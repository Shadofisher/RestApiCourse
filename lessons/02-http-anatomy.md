# Anatomy of an HTTP request and response

Every API call you will ever make is an HTTP **request**, and every answer an HTTP **response**. Both are plain text with a strict layout. Once you can read them, debugging any API becomes much easier.

## The request, line by line

![Anatomy of an HTTP request](../course/public/diagrams/02-request-anatomy.svg)

An HTTP request has four parts:

1. **Request line**: the **method** (what to do), the **target** (which resource, plus an optional query string) and the HTTP **version**.
2. **Headers**: metadata, one per line, as `Name: value`. Header names are case-insensitive.
3. **A blank line**, which marks the end of the headers.
4. **Body** (optional): the data itself. GET requests normally have no body. POST, PUT and PATCH usually do.

## The response, line by line

![Anatomy of an HTTP response](../course/public/diagrams/02-response-anatomy.svg)

A response has the same shape, except the first line is a **status line**: version, a 3-digit **status code** and a human-readable **reason phrase**. Status codes get a whole module (module 5).

## The URL, piece by piece

The target of a request comes from a **URL**:

![Anatomy of a URL](../course/public/diagrams/02-url-anatomy.svg)

| Part | Example | Notes |
|---|---|---|
| scheme | `http://` | `https://` in production: the same HTTP, encrypted with TLS |
| host | `localhost` | Domain name or IP address. It is sent in the `Host` header. |
| port | `:4000` | Optional when it is the default (80 for http, 443 for https) |
| path | `/api/v1/books` | Identifies the resource |
| query string | `?genre=sci-fi&page=2` | `key=value` pairs joined with `&`; modifies the request |
| fragment | `#top` | Only used by browsers; **never sent** to the server |

### URL encoding

Some characters have special meaning in URLs (`?`, `&`, `=`, `#`, `/`, space). To send them as *data* you **percent-encode** them:

| Character | Encoded |
|---|---|
| space | `%20` (or `+` in query strings) |
| `&` | `%26` |
| `=` | `%3D` |
| `#` | `%23` |

`?q=war & peace` would be read as `q=war ` plus a stray parameter ` peace`. Encoded, `?q=war%20%26%20peace` reads correctly.

> **Tip** In JavaScript, `encodeURIComponent('war & peace')` does the encoding for you, and `new URLSearchParams({ q: 'war & peace' })` builds whole query strings safely.

## Seeing the raw messages with curl

curl hides most of the conversation by default. Three flags reveal it:

| Flag | Shows |
|---|---|
| (none) | just the response body |
| `-i` | response **status line + headers** + body |
| `-v` | **everything**: the request you sent (`>` lines) and the response (`<` lines) |

```bash
curl -v http://localhost:4000/api/v1/books/3
```

```http
> GET /api/v1/books/3 HTTP/1.1
> Host: localhost:4000
> User-Agent: curl/8.7.1
> Accept: */*
>
< HTTP/1.1 200 OK
< Content-Type: application/json; charset=utf-8
< ETag: "4b3e5c1a9f0d7e21"
< X-Request-Id: req_000012
< Content-Length: 214
<
{ "id": 3, "title": "Dune", ... }
```

Notice that **curl added headers you never typed** (`Host`, `User-Agent`, `Accept`). Every HTTP client does this. The server sees them all.

## The echo endpoint: a mirror for your requests

The practice API has a special endpoint, `/api/v1/echo`, that replies with **exactly what it received**. It is the perfect place to experiment.

![Three ways to send a request](../course/public/diagrams/02-curl-vs-playground.svg)

```bash
curl "http://localhost:4000/api/v1/echo?name=Ada&lang=en"
```

> **Warning** In bash, `&` means "run in the background". **Always put URLs with query strings in quotes.**

### Sending a body

To send data, you need three things: a method that carries a body (`POST`, `PUT`, `PATCH`), the body itself (`-d`), and a `Content-Type` header saying what format it is in.

```bash
curl -X POST http://localhost:4000/api/v1/echo \
  -H "Content-Type: application/json" \
  -d '{"language": "JavaScript", "level": "beginner"}'
```

| Flag | Meaning |
|---|---|
| `-X POST` | use the POST method |
| `-H "Name: value"` | add a request header (repeat for several) |
| `-d '...'` | send this body (implies POST if no `-X` is given) |
| `\` | continue the command on the next line (bash) |

In the echo reply, look at `bodyType`. The server parsed your JSON because you **told it** the body was JSON. Now try the same request with `-H "Content-Type: text/plain"` and compare.

### Using the Playground instead

In the **🧪 API Playground**:
1. Choose the method, and type the URL.
2. Add headers in the **Headers** tab, one per line.
3. Put the JSON in the **Body** tab. **Format JSON** checks that it is valid.
4. Press **Send** (or <kbd>Ctrl</kbd>+<kbd>Enter</kbd>).
5. Read the status, the **Headers** tab and the **Explain headers** tab.

**Copy as curl / PowerShell / JavaScript** translates whatever you built into code. It is a great way to learn the syntax.

## Common request headers

| Header | Purpose | Example |
|---|---|---|
| `Host` | Which site on the server (required in HTTP/1.1) | `Host: localhost:4000` |
| `Accept` | Formats the client wants back | `Accept: application/json` |
| `Content-Type` | Format of the body being sent | `Content-Type: application/json` |
| `Authorization` | Credentials | `Authorization: Bearer tok_…` |
| `User-Agent` | Which client software is calling | `User-Agent: curl/8.7.1` |
| Custom `X-…` | App-specific metadata | `X-Request-Id: abc123` |

## Hands-on missions

### Mission 02.1: a query parameter

Send a GET to the echo endpoint with a query parameter called `name`:

```bash
curl "http://localhost:4000/api/v1/echo?name=YourName"
```

Find your parameter in the `query` part of the reply.

### Mission 02.2: a JSON body

POST a JSON body that contains a `language` key:

```bash
curl -X POST http://localhost:4000/api/v1/echo -H "Content-Type: application/json" -d '{"language":"JavaScript"}'
```

### Mission 02.3: a custom header

```bash
curl http://localhost:4000/api/v1/echo -H "X-Trainee: YourName"
```

Find `x-trainee` in the reply. Notice that the server shows header names in **lowercase**.

### Mission 02.4: another method

Send a **PATCH** to the echo endpoint with any JSON body.

```bash
curl -X PATCH http://localhost:4000/api/v1/echo -H "Content-Type: application/json" -d '{"x":1}'
```

### Mission 02.5: a plain-text body

```bash
curl -X POST http://localhost:4000/api/v1/echo -H "Content-Type: text/plain" -d 'hello server'
```

Look at `bodyType`. The server treated it as text because of `Content-Type`, not because of what the body "looks like".

> **Try it** Bonus experiment (not graded): send `-d '{"broken": '` with `Content-Type: application/json`. What does the server say, and which status code does it return?

## Key takeaways

- Requests have a **request line, headers, a blank line and an optional body**. Responses have a **status line, headers, a blank line and an optional body**.
- A URL has scheme, host, port, path, query and fragment. **Quote URLs** in the terminal and **encode** special characters.
- `Content-Type` describes the body you **send**. `Accept` describes what you want **back**.
- `curl -i` shows response headers and `curl -v` shows everything. Use them constantly.

Next: [Module 3: Endpoints](03-endpoints.md), the building blocks of every API.
