# Validation, querying and pagination

Your Tasks API works. Now make it **robust**, so that no input can confuse it, and **useful**, so that clients can find what they need. This is level 4 of the Tasks API.

## Never trust the client

![Validation layers](../course/public/diagrams/12-validation.svg)

Anything can arrive in a request: a browser with JavaScript disabled, a buggy mobile app, curl, an attacker's script. **Frontend validation is a convenience for users. Server validation is the actual protection.**

### What to validate

| Check | Example | Status |
|---|---|---|
| Body is parseable | `{"title": ` | 400 |
| Body has the right shape | `[1, 2]` instead of an object | 400 |
| No unknown fields | `{"titel": "x"}` (a typo!) | 422 |
| Required fields present | missing `title` | 422 |
| Correct types | `"done": "yes"` | 422 |
| Ranges and lengths | 5000-character title, `rating: 9` | 422 |
| Enumerations | `priority: "urgent"` | 422 |
| Normalisation | `"  Buy milk  "` → `"Buy milk"` | (not an error) |

### Mass assignment: the silent vulnerability

```js
// ✘ DANGEROUS: copies whatever the client sent
Object.assign(task, ctx.body);       // {"title":"x", "owner":"admin", "id": 1} ... oops

// ✔ SAFE: an allow-list of writable fields
for (const f of ['title', 'done', 'priority']) if (ctx.body[f] !== undefined) task[f] = ctx.body[f];
```

> **Real world** In 2012 a GitHub mass-assignment bug let a user add his SSH key to the Rails organisation by sending one extra field. OWASP now lists this as **API3: Broken Object Property Level Authorization**.

### Report every error at once

```json
{
  "status": 422,
  "title": "Unprocessable Content",
  "errors": [
    { "field": "done", "message": "Must be a boolean." },
    { "field": "priority", "message": "Must be one of: low, medium, high." },
    { "field": "colour", "message": "Unknown field. Allowed: title, done, priority." }
  ]
}
```

A form can then highlight all three fields in one go, instead of the user fixing one problem, resubmitting, and discovering the next.

## Validating query parameters

Everything in a URL is a **string**. `?done=true` gives you `"true"`, not `true`. `?limit=abc` gives you `"abc"`. Parse and check every parameter:

```js
function intParam(value, name, min, max) {
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max)
    throw new HttpError(400, 'Bad Request', `"${name}" must be an integer from ${min} to ${max}.`);
  return Number(value);
}
const limit = intParam(q.limit ?? '20', 'limit', 1, 100);
```

> **Warning** Always cap `limit`. Without a maximum, `?limit=10000000` becomes a denial-of-service attack on your own database (OWASP **API4: Unrestricted Resource Consumption**).

## Level 4 specification

`GET /tasks` supports:

| Parameter | Values | Behaviour |
|---|---|---|
| `done` | `true` / `false` | filter |
| `priority` | `low` / `medium` / `high` | filter |
| `q` | text | case-insensitive search in titles |
| `sort` | `id`, `createdAt`, `title`, `priority`, each optionally prefixed with `-` | default `id`. **Priority sorts by meaning:** low < medium < high. |
| `page` | integer ≥ 1 | default 1 |
| `limit` | integer 1–100 | default 20 |

Response:

```json
{ "data": [ … ], "meta": { "page": 1, "limit": 20, "total": 8, "totalPages": 1 } }
```

Rules:
- Invalid values **and unknown parameters** → **400**.
- `total` counts **after filtering**. `totalPages` is at least 1.
- Titles are **trimmed**. A title that is empty after trimming, or over 200 characters, gets 422.

## Build it

Back in `exercises/tasks-api/server.js`, complete the level 4 TODOs in `listTasks` and `validateTask`.

```bash
npm run check -- 12
```

This runs levels 1–4: your earlier work must keep passing. That safety net is called **regression testing**.

<details>
<summary>💡 Hint: sorting by priority meaning</summary>

```js
const RANK = { low: 1, medium: 2, high: 3 };
items.sort((a, b) => {
  const cmp = field === 'priority' ? RANK[a.priority] - RANK[b.priority]
            : field === 'id' ? a.id - b.id
            : String(a[field]).localeCompare(String(b[field]));
  return (desc ? -cmp : cmp) || a.id - b.id;   // stable tie-breaker
});
```

</details>

<details>
<summary>💡 Hint: the whole listTasks flow</summary>

1. Reject unknown parameter names.
2. Start from `[...store.tasks.values()]`.
3. Apply each filter if present, validating the value.
4. Sort.
5. Parse `page` and `limit`, then `slice((page - 1) * limit, page * limit)`.
6. Respond with `{ data, meta }`.

</details>

## Key takeaways

- Validate **everything**, on the server, and report **all** errors together with field names.
- Use an **allow-list** of writable fields to prevent mass assignment.
- Query parameters are strings: parse them, range-check them, and **cap `limit`**.
- Filter → sort (with a stable tie-breaker) → paginate → describe with `meta`.

Next: [Module 13: Securing your API](13-security.md).
