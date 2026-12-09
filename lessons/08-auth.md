# Authentication and authorization

Most useful APIs need to know **who** is calling, and **what they are allowed to do**. These are two separate questions, and confusing them causes real security bugs.

## Two different questions

![Authentication then authorization](../course/public/diagrams/08-authn-authz.svg)

| | Authentication (AuthN) | Authorization (AuthZ) |
|---|---|---|
| Question | **Who are you?** | **May you do this?** |
| Evidence | Password, token, API key, certificate | Roles, permissions, ownership |
| Failure | **401 Unauthorized** (+ `WWW-Authenticate`) | **403 Forbidden** |
| Analogy | Showing your passport at the airport | Your boarding pass only lets you on *your* flight |

## Ways to authenticate to an API

| Method | How it is sent | Typical use | Notes |
|---|---|---|---|
| **API key** | `X-API-Key: sk_live_…` or `Authorization: Bearer sk_…` | Server-to-server, developer accounts (Stripe, OpenWeather) | Simple; identifies an application, not a user; must be kept secret |
| **HTTP Basic** | `Authorization: Basic base64(user:pass)` | Internal tools, legacy systems | Sends the password on **every** request. Base64 is **not** encryption. |
| **Bearer token** | `Authorization: Bearer <token>` | Most modern APIs ← **Bookshelf** | Short-lived token obtained by logging in once |
| **JWT** | A bearer token that is a signed JSON document | Stateless auth between services | Verifiable without a database lookup |
| **OAuth 2.0** | Bearer tokens issued by an authorization server | "Sign in with Google", third-party access | The industry standard for delegated access |
| **mTLS** | Client certificates in the TLS handshake | Banking, internal service meshes | Strongest; complex to operate |

> **Warning** Credentials must **only** travel over **HTTPS** in production. Anyone who can see the traffic can steal a bearer token, and "bearer" literally means whoever holds it *is* you. The course uses plain HTTP only because everything stays on `localhost`.

> **Warning** Never put secrets in **URLs** (`?api_key=…`). URLs end up in server logs, browser history, proxies and analytics tools.

## Bearer tokens in the Bookshelf API

![Bearer token flow](../course/public/diagrams/08-token-flow.svg)

1. **Log in once**: `POST /auth/token` with username and password. You get `access_token`, `expires_in` (3600 seconds) and `role`.
2. **Send the token with every request**: `Authorization: Bearer <token>`. The server is **stateless**, so it does not remember you between requests. The token *is* the proof.
3. **When the token expires**, you get a 401. Log in again (or use a refresh token, in OAuth).

`GET /api/v1/me` tells you who the server thinks you are:

```bash
TOKEN=$(node trainer.js token reader)
curl http://localhost:4000/api/v1/me -H "Authorization: Bearer $TOKEN"
```

```json
{ "username": "reader", "role": "reader", "permissions": ["books:read", "reviews:write", "exports:create"], "tokenExpiresAt": "…" }
```

### Roles and permissions

The Bookshelf API uses **role-based access control (RBAC)**: each role grants a set of permissions, and each endpoint requires one.

| Permission | reader | editor | admin |
|---|:-:|:-:|:-:|
| `books:read` | ✔ | ✔ | ✔ |
| `reviews:write` | ✔ | ✔ | ✔ |
| `books:write` | | ✔ | ✔ |
| `webhooks:manage` | | ✔ | ✔ |
| `books:delete` | | | ✔ |

> **Real world** GitHub "fine-grained tokens", Google Cloud IAM and AWS IAM are the same idea at a far larger scale: tokens carry **scopes** or **permissions**, and every endpoint checks them.

## JWT: tokens that carry their own claims

Many APIs issue **JSON Web Tokens**. A JWT is three base64url-encoded parts joined by dots:

![A JWT has three parts](../course/public/diagrams/08-jwt.svg)

- The **payload** holds **claims**: `sub` (the subject or user id), `exp` (expiry), `iat` (issued at), `scope` or `role`…
- The **signature** proves the token was issued by someone holding the secret key, and has not been altered.

> **Warning** JWTs are **signed, not encrypted**. Paste one into a decoder and you can read everything. Never put secrets in a JWT payload.

> **Expert** Validating a JWT means checking the **signature**, the **algorithm** (reject `alg: none`), **`exp`**, and the **issuer and audience**. Use a well-tested library; do not hand-roll JWT validation in production.

## OAuth 2.0 in one picture

OAuth lets a user grant **your app** limited access to their data at **another service**, without giving you their password:

![OAuth 2.0 authorization code flow](../course/public/diagrams/08-oauth.svg)

| Flow | When |
|---|---|
| **Authorization code + PKCE** | Apps acting on behalf of a **user** (web, mobile, SPA) |
| **Client credentials** | **Machine-to-machine**: no user involved |
| **Refresh token** | Get a new access token without asking the user again |
| ~~Implicit~~, ~~Password~~ | Legacy; avoid |

## Hands-on missions

### Mission 08.1: fail to log in

```bash
curl -i -X POST http://localhost:4000/api/v1/auth/token -H "Content-Type: application/json" -d '{"username":"reader","password":"wrong"}'
```

Notice that the message does not say **which** part was wrong. Telling an attacker "unknown user" would help them guess valid usernames.

### Mission 08.2: log in as reader

```bash
curl -s -X POST http://localhost:4000/api/v1/auth/token -H "Content-Type: application/json" -d '{"username":"reader","password":"reader123"}'
```

Store the token: `TOKEN=tok_…`

### Mission 08.3: who am I?

```bash
curl -i http://localhost:4000/api/v1/me -H "Authorization: Bearer $TOKEN"
```

### Mission 08.4: a forged or garbage token

```bash
curl -i http://localhost:4000/api/v1/me -H "Authorization: Bearer tok_i_am_the_admin_honest"
```

Note the `WWW-Authenticate: Bearer realm="bookshelf"` header. It tells clients **how** to authenticate.

### Mission 08.5: authenticated but not authorized

As **reader**, try to create a book:

```bash
curl -i -X POST http://localhost:4000/api/v1/books -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"title":"x","author":"y","year":2000,"genre":"classic"}'
```

**403**: the server knows exactly who you are, and that is precisely why it says no.

> **Try it** Compare the 401 and 403 responses side by side in the Playground. Which headers differ? Which `detail` messages?

## Key takeaways

- **AuthN** (who are you, 401) is not **AuthZ** (may you do this, 403).
- Bearer tokens go in the `Authorization` header, over HTTPS, and never in URLs.
- JWTs are readable by anyone and trustworthy only after their signature is verified.
- OAuth 2.0: authorization code + PKCE for users, client credentials for machines.

Next: [Module 9: Consuming APIs from code](09-client-code.md).
