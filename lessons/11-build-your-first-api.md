# Build your first REST API

Time to switch sides. Over the next modules you build the **Tasks API**, a to-do backend, from an empty server to a secured, versioned, production-style API. You use **only Node's built-in `http` module**: no Express, no frameworks. Once you have built routing, parsing and error handling yourself, every framework becomes easy to understand.

## What happens inside an API server

![Inside an API server](../course/public/diagrams/11-server-pipeline.svg)

Every request passes through the same stages. Each stage can **stop early** with the right error:

| Stage | Job | Can fail with |
|---|---|---|
| Parse | Read the method, URL, query and body | 400, 413, 415 |
| Route | Find the handler for method + path | 404, 405 |
| Authenticate / authorize | Who is it? Allowed? | 401, 403 |
| Validate | Are the values acceptable? | 422 |
| Handler | Business logic, and talking to storage | 404, 409, 412 |
| Respond | Status + headers + JSON body | (none) |

> **Real world** Express middleware, Fastify hooks, ASP.NET filters and Spring interceptors are all implementations of this pipeline.

## Node's http module in 30 lines

```js
const http = require('node:http');

const server = http.createServer((req, res) => {
  // req: method, url, headers, and the body arrives as a stream of chunks
  // res: you set the status + headers, then write the body
  if (req.method === 'GET' && req.url === '/hello') {
    const body = JSON.stringify({ message: 'Hello, API!' });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
    return res.end(body);
  }
  res.writeHead(404, { 'Content-Type': 'application/problem+json' });
  res.end(JSON.stringify({ title: 'Not Found', status: 404 }));
});

server.listen(5000, () => console.log('http://localhost:5000'));
```

Two things surprise newcomers:

1. **The body is a stream.** You collect chunks and join them when the `end` event fires.
2. **Nothing is automatic.** No routing, no JSON parsing, no error handling. You will add all of it, which is exactly the point of this module.

### Reading a JSON body

```js
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new HttpError(400, 'Bad Request', 'Malformed JSON')); }
    });
  });
}
```

### A tiny router

```js
const routes = [];
function route(method, pattern, handler) {
  const keys = [];
  // '/tasks/:id' -> /^\/tasks\/([^/]+)$/ and keys = ['id']
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler });
}
```

The starter file includes this router, the error class and the JSON helpers, so you can focus on API behaviour.

## The Tasks API specification

![The Tasks API, level by level](../course/public/diagrams/11-tasks-api-map.svg)

**A task:**

```json
{
  "id": 1,
  "title": "Write tests",
  "done": false,
  "priority": "medium",
  "createdAt": "2026-05-02T10:14:07.120Z",
  "updatedAt": "2026-05-02T10:14:07.120Z"
}
```

| Field | Rules |
|---|---|
| `id` | Integer, assigned by the server, read-only |
| `title` | Required string, 1–200 characters |
| `done` | Boolean, default `false` |
| `priority` | `"low"`, `"medium"` (default) or `"high"` |
| `createdAt`, `updatedAt` | ISO 8601 strings set by the server; `updatedAt` changes on every update |

**Errors** are always `application/problem+json`: `{ type, title, status, detail, instance }`, plus `errors: [{ field, message }]` for 422.

### Level 1: the skeleton

| Request | Response |
|---|---|
| `GET /health` | `200 {"status":"ok"}` (already done in the starter, as an example) |
| `GET /tasks` | `200 {"data": [...]}` |
| any unknown path | `404` problem+json |

### Level 2: create and read

| Request | Response |
|---|---|
| `POST /tasks` `{"title": "…"}` | `201`, `Location: /tasks/{id}`, the task with defaults applied |
| `GET /tasks/{id}` | `200` task, or `404` (also for ids like `abc`: never a 500) |
| malformed JSON, or a non-object body | `400` |
| invalid fields | `422` with **all** errors at once; unknown fields are errors; `id`, `createdAt`, `updatedAt`, `owner` in the body are **ignored** |

### Level 3: update and delete

| Request | Response |
|---|---|
| `PUT /tasks/{id}` | `200`: full replacement (omitted `done`/`priority` revert to defaults); `createdAt` unchanged; `updatedAt` changes |
| `PATCH /tasks/{id}` | `200`: only the fields sent change |
| `DELETE /tasks/{id}` | `204`, empty body. Afterwards GET gives `404`, and DELETE again gives `404`. |
| a method the path does not support (e.g. `DELETE /tasks`) | `405` with `Allow: GET, POST` |
| a body that is not `application/json` | `415` |

## Let's build it

Open **`exercises/tasks-api/server.js`**. Read it top to bottom first (about 5 minutes); every TODO is labelled with its level.

### Run it and poke it

```bash
npm run tasks-api
```

In another terminal (or the Playground, with the URL changed to `:5000`):

```bash
curl -i http://localhost:5000/health
curl -i http://localhost:5000/tasks
```

> **Tip** Restart the server after every code change (<kbd>Ctrl</kbd>+<kbd>C</kbd>, then run it again). Or use Node's watch mode, which restarts it for you: `node --watch exercises/tasks-api/server.js`

### Work level by level

```bash
npm run check -- 11
```

The grader runs level 1, then 2, then 3, and **stops at the first failing level**, showing exactly which tests failed and why. The test messages are written to teach: read them!

Suggested order:
1. `listTasks` → level 1 passes.
2. `readJsonBody` errors (400), `validateTask`, `createTask`, `getTask` → level 2.
3. The 405 handling in the dispatcher, the 415 check, `replaceTask`, `patchTask`, `deleteTask` → level 3.

<details>
<summary>💡 Hint: finding a task by id safely</summary>

```js
function findTask(ctx) {
  const id = ctx.params.id;
  const task = /^\d+$/.test(id) ? store.tasks.get(Number(id)) : undefined;
  if (!task) throw new HttpError(404, 'Not Found', `Task ${id} does not exist.`);
  return task;
}
```

</details>

<details>
<summary>💡 Hint: the 405 response</summary>

`candidates` holds every route whose **path** matched. Their methods are what is allowed:

```js
const allow = [...new Set(candidates.map((r) => r.method))].join(', ');
throw new HttpError(405, 'Method Not Allowed', `${req.method} not allowed`, { headers: { Allow: allow } });
```

</details>

<details>
<summary>💡 Hint: collecting validation errors</summary>

```js
const errors = [];
for (const key of Object.keys(input)) {
  if (!['title', 'done', 'priority'].includes(key) && !['id', 'createdAt', 'updatedAt', 'owner'].includes(key))
    errors.push({ field: key, message: 'Unknown field.' });
}
if (!partial && input.title === undefined) errors.push({ field: 'title', message: 'Required.' });
// ...type checks for title, done, priority...
if (errors.length) throw new HttpError(422, 'Unprocessable Content', 'Validation failed.', { errors });
```

</details>

## Key takeaways

- An API server is a **pipeline**: parse → route → auth → validate → handle → respond, failing fast at each stage.
- The **router** maps method + path to handlers. No path means 404; wrong method means 405 + `Allow`.
- Status codes, `Location`, `Content-Type` and problem+json bodies are **your job**, and they are what make an API pleasant to use.

Next: [Module 12: Validation, querying and pagination](12-validation-and-querying.md).
