# Securing your API

An API is a public door into your data. In this module you learn how attackers actually break APIs (the OWASP API Security Top 10), then add authentication, role-based authorization and object-level checks to your Tasks API (level 5).

## The OWASP API Security Top 10

OWASP (the Open Worldwide Application Security Project) publishes the most common and damaging API vulnerabilities, based on real breaches:

![OWASP API Security Top 10](../course/public/diagrams/13-owasp.svg)

| # | Vulnerability | In plain words | Defence |
|---|---|---|---|
| API1 | **Broken Object Level Authorization** (BOLA) | Change `/orders/1001` to `/orders/1002` and see someone else's order | Check **ownership** on every object access |
| API2 | Broken Authentication | Weak tokens, no expiry, credential stuffing | Strong tokens, expiry, rate-limit logins |
| API3 | Broken Object Property Level Authorization | Mass assignment, or responses that leak hidden fields | Allow-list writable **and** readable fields |
| API4 | Unrestricted Resource Consumption | Huge bodies, `limit=1000000`, unlimited requests | Size limits, caps, rate limiting (module 19) |
| API5 | Broken Function Level Authorization | A normal user calls an admin endpoint | Check **roles** on every endpoint |
| API6 | Unrestricted Access to Sensitive Business Flows | Bots buying all the concert tickets | Business-level rate limits, CAPTCHAs, monitoring |
| API7 | Server-Side Request Forgery (SSRF) | "Fetch this URL for me" → `http://169.254.169.254/` | Validate and allow-list outbound URLs |
| API8 | Security Misconfiguration | Stack traces in errors, permissive CORS, debug mode on | Secure defaults, minimal error detail |
| API9 | Improper Inventory Management | A forgotten `/v1-old` endpoint still live | Inventory and retire old versions (module 17) |
| API10 | Unsafe Consumption of APIs | Trusting data from third-party APIs blindly | Validate upstream data too (module 10) |

## BOLA: the number one API vulnerability

![BOLA](../course/public/diagrams/13-bola.svg)

Authentication alone does **not** protect objects. Mallory is a legitimate, logged-in user. The bug is that the server never checks whether *this* object belongs to *this* user.

```js
// ✘ Vulnerable
const order = db.orders.get(id);
return send(200, order);

// ✔ Fixed: object-level authorization on EVERY access
const order = db.orders.get(id);
if (!order || (order.ownerId !== user.id && user.role !== 'admin')) throw new HttpError(404, …);
```

> **Expert** Return **404 rather than 403** when you do not want to reveal that an object *exists* (e.g. private repositories on GitHub). The Tasks API returns 403 so the tests can tell the cases apart; either is defensible if you document it.

## Authentication done right

- **Compare secrets in constant time.** `a === b` stops at the first different character, so attackers can measure response times to guess a token one character at a time.

```js
const crypto = require('node:crypto');
function safeEqual(a, b) {
  const ab = Buffer.from(a), bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}
```

- **Authenticate before doing any work.** Check credentials before parsing bodies or touching the database.
- **401 includes `WWW-Authenticate`**, so the client knows the scheme.
- **Tokens expire.** Store only **hashes** of API keys; show the key once, at creation.
- **Never trust identity fields from the body.** The owner comes from the token, never from `{"owner": "alice"}`.

## Defensive defaults

| Default | Why |
|---|---|
| Limit body size (here, 100 KB → **413**) | Memory-exhaustion DoS |
| `X-Content-Type-Options: nosniff` | Stops browsers from "sniffing" JSON as HTML or script |
| Generic 500 messages; details only in server logs | Stack traces help attackers |
| Cap page sizes | Resource exhaustion |
| HTTPS everywhere (in production) | Tokens in transit |
| Least privilege | A read-only token cannot write |

## Level 5 specification

Your Tasks API gets a **secure mode**: `createApp({ requireAuth: true })`, or `npm run tasks-api -- --secure`.

| Token (`Authorization: Bearer …`) | User | Role |
|---|---|---|
| `alice-token` | alice | user |
| `bob-token` | bob | user |
| `admin-token` | admin | admin |
| `reader-token` | reader | reader |

Rules in secure mode:

| Situation | Response |
|---|---|
| `GET` requests | public, no token needed |
| `POST`/`PUT`/`PATCH`/`DELETE` without a token, with a wrong scheme, or with an unknown token | **401** + `WWW-Authenticate: Bearer`, checked **before** the body is parsed |
| `reader` role writes | **403** |
| creating a task | `owner` = the token's user (any `owner` in the body is ignored) |
| a `user` modifying or deleting **someone else's** task | **403** (BOLA protection) |
| `admin` | may modify any task |
| body > 100 KB | **413** |
| every response | `X-Content-Type-Options: nosniff` |

With `requireAuth: false` (levels 1–4) everything behaves as before, so your earlier levels keep passing.

## Build it

Complete the level 5 TODOs: `authenticateWrite`, the call to it in the dispatcher, ownership checks in `replaceTask`/`patchTask`/`deleteTask`, the size limit in `readJsonBody`, and the nosniff header.

```bash
npm run check -- 13
```

Then try it by hand:

```bash
npm run tasks-api -- --secure
curl -i -X POST http://localhost:5000/tasks -H "Content-Type: application/json" -d '{"title":"x"}'
curl -i -X POST http://localhost:5000/tasks -H "Authorization: Bearer alice-token" -H "Content-Type: application/json" -d '{"title":"Alice task"}'
curl -i -X DELETE http://localhost:5000/tasks/1 -H "Authorization: Bearer bob-token"
```

<details>
<summary>💡 Hint: counting body bytes</summary>

```js
let size = 0, tooBig = false;
req.on('data', (c) => { size += c.length; if (size > 100 * 1024) tooBig = true; else chunks.push(c); });
req.on('end', () => { if (tooBig) return reject(new HttpError(413, 'Content Too Large', '…')); /* … */ });
```

Keep consuming the stream: do not stop reading. If you stop, the client may hang waiting to finish its upload.

</details>

## Key takeaways

- Authentication answers "who?". Authorization must also be checked **per function** (roles) and **per object** (ownership).
- BOLA is the most common API vulnerability: check ownership on **every** object access.
- Constant-time comparison, early authentication, size limits and minimal error detail are cheap and essential.

Next: [Module 14: Testing APIs](14-testing.md).
