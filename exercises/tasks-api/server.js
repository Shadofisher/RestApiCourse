'use strict';
/**
 * ============================================================================
 *  YOUR PROJECT: the Tasks API
 * ============================================================================
 *  You build this file up over five modules. Each level has automated tests:
 *
 *    Level 1-3  Module 11  Build your first REST API      npm run check -- 11
 *    Level 4    Module 12  Validation, querying, paging   npm run check -- 12
 *    Level 5    Module 13  Securing your API              npm run check -- 13
 *    Level 6    Module 15  ETags + idempotency            npm run check -- 15
 *    Level 7    Module 17  Versioning (/v2)               npm run check -- 17
 *
 *  Run it by hand:   npm run tasks-api              -> http://localhost:5000
 *                    npm run tasks-api -- --secure  (auth on, from level 5)
 *  Then call it with curl or the course Playground (change the URL to :5000).
 *
 *  Only Node's built-in modules are used: no frameworks. That is deliberate.
 *  Once you have built the routing, parsing and error handling yourself,
 *  frameworks like Express or Fastify will hold no mysteries.
 *
 *  Look for "TODO" comments. Read the lesson for the full specification.
 * ============================================================================
 */
const http = require('node:http');
const crypto = require('node:crypto'); // you will need this from level 5 (timingSafeEqual) and level 6 (hashes)

const PRIORITIES = ['low', 'medium', 'high'];

// Tokens for level 5. Each token maps to a user and a role.
const DEFAULT_TOKENS = {
  'alice-token': { user: 'alice', role: 'user' },
  'bob-token': { user: 'bob', role: 'user' },
  'admin-token': { user: 'admin', role: 'admin' },
  'reader-token': { user: 'reader', role: 'reader' },
};

/** Throw one of these anywhere in a handler to send an error response. */
class HttpError extends Error {
  constructor(status, title, detail, extra = {}) {
    super(detail);
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.headers = extra.headers || {}; // e.g. { Allow: 'GET, POST' }
    this.errors = extra.errors;         // e.g. [{ field: 'title', message: 'Required.' }]
  }
}

/**
 * Creates the server. Tests call createApp({ requireAuth: false }) for levels 1-4
 * and createApp({ requireAuth: true }) for level 5.
 */
function createApp(options = {}) {
  const requireAuth = options.requireAuth ?? false;
  const tokens = options.tokens || DEFAULT_TOKENS;

  // In-memory "database". Every createApp() call gets its own fresh store.
  const store = {
    tasks: new Map(), // id -> task object
    nextId: 1,
  };

  // ---------------------------------------------------------------------------
  // Routing table. route('GET', '/tasks/:id', handler) -> ctx.params.id
  // ---------------------------------------------------------------------------
  const routes = [];
  function route(method, pattern, handler) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    routes.push({ method, re, keys, handler });
  }

  route('GET', '/health', (ctx) => sendJson(ctx, 200, { status: 'ok' })); // example: already done for you!
  route('GET', '/tasks', listTasks);
  route('POST', '/tasks', createTask);
  route('GET', '/tasks/:id', getTask);
  route('PUT', '/tasks/:id', replaceTask);
  route('PATCH', '/tasks/:id', patchTask);
  route('DELETE', '/tasks/:id', deleteTask);
  // TODO (level 7): add GET /v2/tasks, POST /v2/tasks and GET /v2/tasks/:id

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const ctx = {
      req, res, url,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams), // ?done=true -> { done: 'true' }  (always strings!)
      params: {},
      body: undefined,
      user: null,
    };
    // TODO (level 5): add the security header X-Content-Type-Options: nosniff to every response.

    try {
      const candidates = routes.filter((r) => r.re.test(ctx.path));
      if (!candidates.length) {
        throw new HttpError(404, 'Not Found', `No resource at ${ctx.path}.`);
      }
      const match = candidates.find((r) => r.method === req.method);
      if (!match) {
        // TODO (level 3): the PATH exists but not with this METHOD. That is not a 404:
        //   respond 405 Method Not Allowed with an Allow header listing the methods
        //   that DO exist for this path (look at `candidates`).
        throw new HttpError(404, 'Not Found', `No resource at ${ctx.path}.`);
      }
      const m = match.re.exec(ctx.path);
      match.keys.forEach((k, i) => { ctx.params[k] = decodeURIComponent(m[i + 1]); });

      // TODO (level 7): for paths starting with /tasks add the headers
      //   Deprecation, Sunset (an HTTP date) and Link: </v2/tasks>; rel="successor-version"

      // TODO (level 5): for POST, PUT, PATCH and DELETE call authenticateWrite(ctx) here,
      //   BEFORE reading the body.

      if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
        ctx.body = await readJsonBody(req);
      }
      await match.handler(ctx);
    } catch (err) {
      if (err instanceof HttpError) return sendProblem(ctx, err);
      console.error(err); // details stay in the server log...
      sendProblem(ctx, new HttpError(500, 'Internal Server Error', 'Unexpected error.')); // ...never sent to clients
    }
  });

  // ---------------------------------------------------------------------------
  // Helpers (provided)
  // ---------------------------------------------------------------------------
  function sendJson(ctx, status, data, headers = {}) {
    const body = JSON.stringify(data);
    ctx.res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      ...headers,
    });
    ctx.res.end(body);
  }

  /** Sends an RFC 9457 problem+json error. */
  function sendProblem(ctx, err) {
    const problem = { type: 'about:blank', title: err.title, status: err.status, detail: err.detail, instance: ctx.path };
    if (err.errors) problem.errors = err.errors;
    const body = JSON.stringify(problem);
    ctx.res.writeHead(err.status, {
      'Content-Type': 'application/problem+json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      ...err.headers,
    });
    ctx.res.end(body);
  }

  /** Reads the request body and parses it as JSON. */
  function readJsonBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      // TODO (level 5): count the bytes as they arrive; over 100 KB -> 413 Content Too Large.
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        req.rawBody = raw; // handy for level 6 (hash the body for Idempotency-Key)
        // TODO (level 3): if the Content-Type header is not application/json -> 415 Unsupported Media Type
        // TODO (level 2): empty body or malformed JSON -> 400 Bad Request
        //                 a JSON value that is not an object (e.g. an array) -> 400 Bad Request
        try {
          resolve(JSON.parse(raw));
        } catch (e) {
          reject(e); // <- this currently becomes a 500. Fix it!
        }
      });
      req.on('error', reject);
    });
  }

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------
  /**
   * TODO (level 2): validate a task body. Collect ALL problems, then throw ONE
   *   HttpError(422, 'Unprocessable Content', 'Validation failed.', { errors })
   * Rules:
   *   - title: required (unless partial), non-empty string, max 200 chars (level 4: after trimming)
   *   - done: optional boolean
   *   - priority: optional, one of PRIORITIES
   *   - unknown fields -> error. Read-only fields (id, createdAt, updatedAt, owner) are silently ignored.
   */
  function validateTask(input, { partial = false } = {}) {
    const errors = [];
    // ...your checks here...
    if (errors.length) throw new HttpError(422, 'Unprocessable Content', 'Validation failed.', { errors });
  }

  // ---------------------------------------------------------------------------
  // Handlers - this is where most of your work goes
  // ---------------------------------------------------------------------------

  /** GET /tasks */
  function listTasks(ctx) {
    // TODO (level 1): respond 200 with { data: [ ...all tasks... ] }
    // TODO (level 4): filtering (?done, ?priority, ?q), sorting (?sort), pagination (?page, ?limit)
    //                 and a meta object: { page, limit, total, totalPages }. Invalid/unknown params -> 400.
    throw new HttpError(501, 'Not Implemented', 'GET /tasks is not implemented yet.');
  }

  /** POST /tasks */
  function createTask(ctx) {
    // TODO (level 2): validateTask(ctx.body), build the task with defaults:
    //   { id, title, done: false, priority: 'medium', createdAt, updatedAt }   (dates: new Date().toISOString())
    //   store it, respond 201 with the task and a Location: /tasks/{id} header.
    // TODO (level 5): when requireAuth, set task.owner = ctx.user.user
    // TODO (level 6): support the Idempotency-Key header
    throw new HttpError(501, 'Not Implemented', 'POST /tasks is not implemented yet.');
  }

  /** GET /tasks/:id */
  function getTask(ctx) {
    // TODO (level 2): 200 with the task, or 404 if it does not exist (also for ids like "abc").
    // TODO (level 6): ETag header; If-None-Match -> 304 with no body.
    throw new HttpError(501, 'Not Implemented', 'GET /tasks/:id is not implemented yet.');
  }

  /** PUT /tasks/:id (full replacement) */
  function replaceTask(ctx) {
    // TODO (level 3): 404 if missing; validate (title required); replace title, done, priority
    //   (omitted -> defaults); keep id and createdAt; update updatedAt; respond 200 with the task.
    // TODO (level 5): only the owner or an admin may modify -> otherwise 403
    // TODO (level 6): If-Match -> 412 Precondition Failed when the ETag does not match
    throw new HttpError(501, 'Not Implemented', 'PUT /tasks/:id is not implemented yet.');
  }

  /** PATCH /tasks/:id (partial update) */
  function patchTask(ctx) {
    // TODO (level 3): like PUT, but only change the fields that were sent (validateTask(..., { partial: true })).
    throw new HttpError(501, 'Not Implemented', 'PATCH /tasks/:id is not implemented yet.');
  }

  /** DELETE /tasks/:id */
  function deleteTask(ctx) {
    // TODO (level 3): 404 if missing; otherwise remove it and respond 204 with NO body:
    //   ctx.res.writeHead(204); ctx.res.end();
    throw new HttpError(501, 'Not Implemented', 'DELETE /tasks/:id is not implemented yet.');
  }

  // ---------------------------------------------------------------------------
  // Level 5: authentication + authorization
  // ---------------------------------------------------------------------------
  function authenticateWrite(ctx) {
    if (!requireAuth) return;
    // TODO (level 5):
    //  - read the Authorization header; it must be "Bearer <token>", otherwise 401 with WWW-Authenticate: Bearer
    //  - look the token up in `tokens` (compare with crypto.timingSafeEqual); unknown -> 401
    //  - set ctx.user = { user, role }
    //  - role 'reader' -> 403 Forbidden (authenticated, but not allowed to write)
  }

  // TODO (level 7): v2 handlers. The representation becomes
  //   { id, title, status: 'open' | 'done', priority, createdAt, updatedAt, _links: { self: { href } } }
  //   and GET /v2/tasks uses cursor pagination: ?limit=&cursor=  ->  { data, page: { limit, hasMore, nextCursor } }

  return server;
}

module.exports = { createApp };

// Run directly:  node exercises/tasks-api/server.js [--secure]
if (require.main === module) {
  const port = Number(process.env.TASKS_PORT || 5000);
  const secure = process.argv.includes('--secure');
  createApp({ requireAuth: secure }).listen(port, () => {
    console.log(`Tasks API listening on http://localhost:${port}${secure ? '  [auth ON]' : ''}`);
    console.log('Try:  curl -i http://localhost:' + port + '/health');
  });
}
