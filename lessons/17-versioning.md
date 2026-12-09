# Versioning and evolving APIs

Once other people depend on your API, every change is a risk: one renamed field can break a thousand integrations at 3 a.m. Experts evolve APIs **without breaking clients**, and when they must break something, they do it with a plan.

## Breaking vs non-breaking changes

![Breaking vs non-breaking changes](../course/public/diagrams/17-breaking-changes.svg)

The golden rule is to make **additive** changes, which old clients can safely ignore. This relies on clients following the **tolerant reader** principle: ignore fields you do not recognise, and depend only on what you use.

> **Warning** Adding an enum value **can** break clients that use exhaustive `switch` statements, such as a mobile app that crashes on an unknown `status`. Document that enums may grow, and code your clients defensively.

## Versioning strategies

| Strategy | Example | Used by | Notes |
|---|---|---|---|
| **URI path** | `/api/v1/books`, `/api/v2/books` | Most public APIs; **Bookshelf** | Visible, simple, easy to route and cache |
| Header | `Api-Version: 2026-05-01` | Stripe (date-based), Azure | Clean URLs; easy to forget |
| Media type | `Accept: application/vnd.bookshelf.v2+json` | GitHub (historically) | Most "RESTful"; hardest to use |
| Query | `?api-version=2.0` | Some Azure services | Easy to add; muddles caching |

> **Expert** Stripe pins each account to the API version it first used, and upgrades responses through a chain of version "transformations". This lets Stripe ship changes weekly without breaking anyone. Read their engineering blog post *"APIs as infrastructure: future-proofing Stripe with versioning"*.

## The lifecycle of a version

![API lifecycle](../course/public/diagrams/17-version-timeline.svg)

1. **Release v2** while v1 keeps working.
2. **Announce the deprecation** of v1: in your changelog, by email, and **in the responses themselves**:

```http
Deprecation: @1735689600
Sunset: Wed, 31 Dec 2025 23:59:59 GMT
Link: </api/v1/books>; rel="successor-version"
```

| Header | Standard | Means |
|---|---|---|
| `Deprecation` | RFC 9745 | This endpoint is deprecated (since this date) |
| `Sunset` | RFC 8594 | It may stop working after this date |
| `Link rel="successor-version"` | RFC 5829 | Here is what to use instead |

3. **Monitor** who still calls v1 (logs, API keys) and contact them.
4. **Sunset**: after the date, return `410 Gone` with a helpful message.

## Cursor pagination

Version 2 of the Bookshelf API also switches to **cursor pagination**:

![Offset vs cursor pagination](../course/public/diagrams/17-cursor-vs-offset.svg)

```json
{
  "data": [ … ],
  "page": { "limit": 5, "hasMore": true, "nextCursor": "eyJhZnRlciI6NX0" },
  "_links": { "self": {…}, "next": { "href": "/api/v2/books?limit=5&cursor=eyJhZnRlciI6NX0" } }
}
```

The cursor is **opaque**: clients pass it back untouched. Inside it is just `{"after": 5}`, base64url-encoded. The server is free to change what is inside without breaking anyone.

## Hypermedia (HATEOAS)

v2 responses also include `_links`: URLs to related resources, so clients can **navigate instead of constructing URLs**. This is the "Hypermedia As The Engine Of Application State" constraint of REST. Few APIs follow it fully, but `self`, `next` and related links are widely used, and they make evolution easier.

## Hands-on missions (practice API)

### Mission 17.1: meet a deprecated API

```bash
curl -i http://localhost:4000/api/v0/books
```

Find the `Deprecation`, `Sunset`, `Link` and `Warning` headers. Notice also how *different* the v0 representation is (`name`, `writer`). That is why breaking changes need new versions.

### Mission 17.2: call v2

```bash
curl -i "http://localhost:4000/api/v2/books?limit=5"
```

Compare it with v1: `author` is now an object, `available` became `availability`, and there are `_links`.

### Mission 17.3: follow the cursor

Take `page.nextCursor` from the previous response, and request the next page with it:

```bash
curl -i "http://localhost:4000/api/v2/books?limit=5&cursor=PASTE_NEXT_CURSOR"
```

Then try a fake cursor, `?cursor=abc`. What do you get?

## Code project: Tasks API level 7

Evolve your Tasks API without breaking v1:

| Requirement | Detail |
|---|---|
| v1 (`/tasks…`) keeps working | …and now announces `Deprecation`, `Sunset` (an HTTP date) and `Link: </v2/tasks>; rel="successor-version"` |
| `GET /v2/tasks/{id}` | `{ id, title, status: "open" \| "done", priority, createdAt, updatedAt, _links: { self: { href: "/v2/tasks/{id}" } } }`, without `done` |
| `POST /v2/tasks` | accepts `{ title, status?, priority? }`; `done` is **not** a v2 field (422); responds 201 + `Location: /v2/tasks/{id}` |
| `GET /v2/tasks?limit=&cursor=` | cursor pagination in id order: `{ data, page: { limit, hasMore, nextCursor } }`; a bad cursor → 400 |
| One store | v1 and v2 are two **representations** of the same tasks |

```bash
npm run check -- 17
```

<details>
<summary>💡 Hint: encoding a cursor</summary>

```js
const encode = (lastId) => Buffer.from(JSON.stringify({ after: lastId })).toString('base64url');
const decode = (cursor) => JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')).after;
```

Wrap `decode` in try/catch, and check that the result is an integer. Anything else is a 400.

</details>

## Key takeaways

- Prefer **additive, non-breaking** changes; clients should be **tolerant readers**.
- When you must break: a **new version**, overlap, `Deprecation`/`Sunset` headers, monitoring, then sunset.
- Cursor pagination is stable and fast; cursors are opaque.
- Hypermedia links let clients navigate rather than build URLs.

Next: [Module 18: Async operations and webhooks](18-async-and-webhooks.md).
