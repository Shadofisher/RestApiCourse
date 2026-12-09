'use strict';
/**
 * Bookshelf Practice API
 * ----------------------
 * A deliberately "well-behaved" REST API used throughout the course. You call it
 * with curl / Postman / code, and the course grader inspects what you did.
 *
 * Zero dependencies: only Node's built-in modules.
 *
 *   npm run api            -> http://localhost:4000
 *
 * Feel free to read this file! It is also an example of how a REST API is built
 * from first principles (routing, content negotiation, validation, auth, ETags,
 * idempotency keys, rate limiting, async jobs and webhooks).
 */
const http = require('node:http');
const crypto = require('node:crypto');
const seed = require('./seed');

const PREFIX = '/api/v1';
const GENRES = ['classic', 'sci-fi', 'fantasy', 'mystery', 'horror', 'non-fiction'];
const SEED_TIME = '2025-01-01T00:00:00.000Z';
const USERS = {
  reader: { password: 'reader123', role: 'reader' },
  editor: { password: 'editor123', role: 'editor' },
  admin: { password: 'admin123', role: 'admin' },
};
const PERMISSIONS = {
  reader: ['books:read', 'reviews:write', 'exports:create'],
  editor: ['books:read', 'reviews:write', 'exports:create', 'books:write', 'webhooks:manage'],
  admin: ['books:read', 'reviews:write', 'exports:create', 'books:write', 'webhooks:manage', 'books:delete'],
};
const TOKEN_TTL_SECONDS = 3600;
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10_000;
const FLAKY_FAILURES = 2;
const JOB_DURATION_MS = 3000;
const V0_SUNSET = 'Wed, 31 Dec 2025 23:59:59 GMT';
const V0_DEPRECATED_AT = '@1735689600'; // RFC 9745 format: Unix time of 2025-01-01

class HttpError extends Error {
  constructor(status, title, detail, extra = {}) {
    super(detail);
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.headers = extra.headers || {};
    this.errors = extra.errors;
  }
}

const STATUS_COLORS = { 2: 32, 3: 36, 4: 33, 5: 31 };

function createPracticeApi(options = {}) {
  const quiet = options.quiet ?? false;
  const state = {};

  function reset() {
    state.books = seed.books.map((b) => ({ ...b, createdAt: SEED_TIME, updatedAt: SEED_TIME }));
    state.nextBookId = state.books.length + 1;
    state.reviews = seed.reviews.map((r) => ({ ...r, createdAt: SEED_TIME }));
    state.nextReviewId = state.reviews.length + 1;
    state.log = [];
    state.seq = 0;
    state.requestCounter = 0;
    state.tokens = new Map();
    state.idempotency = new Map();
    state.rate = new Map();
    state.flaky = new Map();
    state.jobs = new Map();
    state.nextJobId = 1;
    state.webhooks = new Map();
    state.nextWebhookId = 1;
    state.deliveries = [];
  }
  reset();

  // ---------------------------------------------------------------- routes
  const routes = [
    { path: /^\/$/, handlers: { GET: rootInfo } },
    { path: /^\/api\/v1\/?$/, handlers: { GET: apiIndex } },
    { path: /^\/api\/v1\/echo$/, lenientBody: true,
      handlers: { GET: echo, POST: echo, PUT: echo, PATCH: echo, DELETE: echo } },
    { path: /^\/api\/v1\/auth\/token$/, handlers: { POST: issueToken } },
    { path: /^\/api\/v1\/me$/, handlers: { GET: me } },
    { path: /^\/api\/v1\/books$/, produces: ['application/json', 'text/csv'],
      handlers: { GET: listBooks, POST: createBook } },
    { path: /^\/api\/v1\/books\/([^/]+)$/,
      handlers: { GET: getBook, PUT: replaceBook, PATCH: patchBook, DELETE: deleteBook } },
    { path: /^\/api\/v1\/books\/([^/]+)\/reviews$/, handlers: { GET: listReviews, POST: createReview } },
    { path: /^\/api\/v1\/books\/([^/]+)\/reviews\/([^/]+)$/, handlers: { GET: getReview } },
    { path: /^\/api\/v1\/limited$/, handlers: { GET: limited } },
    { path: /^\/api\/v1\/flaky$/, handlers: { GET: flaky } },
    { path: /^\/api\/v1\/exports$/, handlers: { POST: createExport } },
    { path: /^\/api\/v1\/jobs\/([^/]+)$/, handlers: { GET: getJob } },
    { path: /^\/api\/v1\/exports\/([^/]+)$/, produces: ['application/json', 'text/csv'],
      handlers: { GET: getExport } },
    { path: /^\/api\/v1\/webhooks$/, handlers: { GET: listWebhooks, POST: createWebhook } },
    { path: /^\/api\/v1\/webhooks\/([^/]+)$/, handlers: { GET: getWebhook, DELETE: deleteWebhook } },
    { path: /^\/api\/v1\/webhooks\/([^/]+)\/test$/, handlers: { POST: testWebhook } },
    { path: /^\/api\/v1\/webhooks\/([^/]+)\/deliveries$/, handlers: { GET: listDeliveries } },
    // Versioning demo
    { path: /^\/api\/v0\/books$/, handlers: { GET: legacyListBooks } },
    { path: /^\/api\/v2\/books$/, handlers: { GET: v2ListBooks } },
    { path: /^\/api\/v2\/books\/([^/]+)$/, handlers: { GET: v2GetBook } },
    // Course grader endpoints (not part of the "real" API, not logged)
    { path: /^\/__trainer\/log$/, internal: true, handlers: { GET: trainerLog, DELETE: trainerClearLog } },
    { path: /^\/__trainer\/reset$/, internal: true, handlers: { POST: trainerReset } },
  ];

  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      console.error(err);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  server.reset = reset;
  server.state = state;

  async function handle(req, res) {
    const started = process.hrtime.bigint();
    const url = new URL(req.url, 'http://localhost');
    const ctx = {
      req, res, url,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      params: [],
      body: undefined,
      rawBody: '',
      user: null,
      meta: {},
      requestId: `req_${(++state.requestCounter).toString().padStart(6, '0')}`,
    };
    res.setHeader('X-Request-Id', ctx.requestId);
    setCors(res, req);
    ctx.rawBody = await readBody(req);

    const route = routes.find((r) => r.path.test(ctx.path));
    if (!route || !route.internal) {
      res.on('finish', () => {
        logRequest(ctx);
        if (!quiet) {
          const ms = Number(process.hrtime.bigint() - started) / 1e6;
          const color = STATUS_COLORS[String(res.statusCode)[0]] || 0;
          console.log(`\x1b[2m${new Date().toLocaleTimeString()}\x1b[0m ${req.method.padEnd(7)} ${req.url}  \x1b[${color}m${res.statusCode}\x1b[0m \x1b[2m${ms.toFixed(1)}ms${ctx.user ? ' user=' + ctx.user.username : ''}\x1b[0m`);
        }
      });
    }

    try {
      if (!route) {
        throw new HttpError(404, 'Not Found',
          `No resource exists at ${ctx.path}. Try GET ${PREFIX} to discover what is available.`);
      }
      ctx.params = route.path.exec(ctx.path).slice(1).map(decodeURIComponent);
      const allowed = allowedMethods(route);

      if (req.method === 'OPTIONS') {
        res.writeHead(204, { Allow: allowed, 'Access-Control-Allow-Methods': allowed });
        return res.end();
      }
      const method = req.method === 'HEAD' ? 'GET' : req.method;
      const handler = route.handlers[method];
      if (!handler) {
        throw new HttpError(405, 'Method Not Allowed',
          `${req.method} is not supported on ${ctx.path}. Allowed methods: ${allowed}.`,
          { headers: { Allow: allowed } });
      }

      const produces = route.produces || ['application/json'];
      ctx.responseType = negotiate(req.headers.accept, produces);
      if (!ctx.responseType) {
        throw new HttpError(406, 'Not Acceptable',
          `This resource can be represented as ${produces.join(' or ')}, but your Accept header asked for "${req.headers.accept}".`);
      }

      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) parseBody(ctx, route.lenientBody);
      await handler(ctx);
    } catch (err) {
      if (err instanceof HttpError) return sendProblem(ctx, err);
      console.error(err);
      return sendProblem(ctx, new HttpError(500, 'Internal Server Error', 'Something went wrong on the server.'));
    }
  }

  // ---------------------------------------------------------------- plumbing
  function allowedMethods(route) {
    const methods = Object.keys(route.handlers);
    if (methods.includes('GET')) methods.push('HEAD');
    methods.push('OPTIONS');
    return methods.join(', ');
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > 1_000_000) { reject(new Error('Body too large')); req.destroy(); return; }
        chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
  }

  function parseBody(ctx, lenient) {
    if (!ctx.rawBody) return;
    const ct = (ctx.req.headers['content-type'] || '').toLowerCase();
    const isJson = /^application\/([\w.-]+\+)?json\b/.test(ct);
    if (!isJson) {
      if (lenient) { ctx.body = ctx.rawBody; ctx.bodyType = 'text'; return; }
      throw new HttpError(415, 'Unsupported Media Type',
        `This endpoint only accepts JSON bodies, but you sent Content-Type: ${ct || '(none)'}. ` +
        'Add the header "Content-Type: application/json".');
    }
    try {
      ctx.body = JSON.parse(ctx.rawBody);
      ctx.bodyType = 'json';
    } catch (e) {
      throw new HttpError(400, 'Bad Request', `The request body is not valid JSON: ${e.message}`);
    }
  }

  function requireObjectBody(ctx) {
    if (ctx.body === undefined) {
      throw new HttpError(400, 'Bad Request', 'This request needs a JSON body, but none was sent.');
    }
    if (ctx.body === null || typeof ctx.body !== 'object' || Array.isArray(ctx.body)) {
      throw new HttpError(400, 'Bad Request', 'The JSON body must be an object, e.g. {"title": "..."}.');
    }
    return ctx.body;
  }

  function setCors(res, req) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    // Reflect whatever headers a browser asks to send (fine for a local training API;
    // a production API would list exactly the headers it accepts).
    res.setHeader('Access-Control-Allow-Headers', (req && req.headers['access-control-request-headers']) ||
      'Content-Type, Authorization, If-Match, If-None-Match, Idempotency-Key, X-Client-Id, X-Trainee');
    res.setHeader('Access-Control-Expose-Headers',
      'ETag, Location, Link, Allow, Cache-Control, Last-Modified, Content-Length, WWW-Authenticate, X-Total-Count, X-Request-Id, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After, Idempotent-Replayed, Deprecation, Sunset, Warning');
    res.setHeader('Access-Control-Max-Age', '600');
  }

  function negotiate(accept, offered) {
    if (!accept) return offered[0];
    const ranges = accept.split(',')
      .map((part) => {
        const [type, ...params] = part.trim().split(';');
        let q = 1;
        for (const p of params) {
          const [k, v] = p.trim().split('=');
          if (k === 'q') q = parseFloat(v);
        }
        return { type: type.trim().toLowerCase(), q: Number.isNaN(q) ? 0 : q };
      })
      .filter((r) => r.q > 0)
      .sort((a, b) => b.q - a.q);
    for (const r of ranges) {
      if (r.type === '*/*') return offered[0];
      if (r.type.endsWith('/*')) {
        const m = offered.find((o) => o.startsWith(r.type.slice(0, -1)));
        if (m) return m;
        continue;
      }
      if (r.type === 'application/problem+json' && offered.includes('application/json')) return 'application/json';
      if (offered.includes(r.type)) return r.type;
    }
    return null;
  }

  function sendJson(ctx, status, data, headers = {}) {
    const body = JSON.stringify(data, null, 2);
    ctx.res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      ...headers,
    });
    ctx.res.end(body);
  }

  function sendText(ctx, status, text, type, headers = {}) {
    ctx.res.writeHead(status, {
      'Content-Type': `${type}; charset=utf-8`,
      'Content-Length': Buffer.byteLength(text),
      ...headers,
    });
    ctx.res.end(text);
  }

  function sendProblem(ctx, err) {
    const problem = {
      type: 'about:blank',
      title: err.title,
      status: err.status,
      detail: err.detail,
      instance: ctx.path,
      requestId: ctx.requestId,
    };
    if (err.errors) problem.errors = err.errors;
    const body = JSON.stringify(problem, null, 2);
    ctx.res.writeHead(err.status, {
      'Content-Type': 'application/problem+json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      ...err.headers,
    });
    ctx.res.end(body);
  }

  function logRequest(ctx) {
    const headers = { ...ctx.req.headers };
    if (headers.authorization) headers.authorization = maskAuth(headers.authorization);
    let body;
    if (ctx.body !== undefined) body = ctx.body;
    else if (ctx.rawBody) body = ctx.rawBody.slice(0, 2000);
    state.log.push({
      seq: ++state.seq,
      time: new Date().toISOString(),
      method: ctx.req.method,
      path: ctx.path,
      query: ctx.query,
      headers,
      body,
      status: ctx.res.statusCode,
      responseType: String(ctx.res.getHeader('content-type') || ''),
      user: ctx.user ? ctx.user.username : null,
      replayed: !!ctx.meta.replayed,
    });
    if (state.log.length > 2000) state.log.shift();
  }

  function maskAuth(value) {
    const m = /^(\w+)\s+(.+)$/.exec(value);
    if (!m) return '***';
    const secret = m[2];
    return `${m[1]} ${secret.slice(0, 8)}…`;
  }

  const hash = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const etagOf = (obj) => `"${hash(JSON.stringify(obj)).slice(0, 16)}"`;
  const clientKey = (ctx) => ctx.req.headers['x-client-id'] || ctx.req.socket.remoteAddress || 'unknown';

  // ---------------------------------------------------------------- auth
  function authenticate(ctx) {
    const header = ctx.req.headers.authorization;
    const challenge = { headers: { 'WWW-Authenticate': 'Bearer realm="bookshelf"' } };
    if (!header) {
      throw new HttpError(401, 'Unauthorized',
        'Missing Authorization header. Get a token from POST /api/v1/auth/token and send "Authorization: Bearer <token>".',
        challenge);
    }
    const m = /^Bearer\s+(\S+)$/i.exec(header);
    if (!m) {
      throw new HttpError(401, 'Unauthorized',
        'The Authorization header must use the Bearer scheme: "Authorization: Bearer <token>".', challenge);
    }
    const t = state.tokens.get(m[1]);
    if (!t || t.expiresAt < Date.now()) {
      throw new HttpError(401, 'Unauthorized',
        'Token is invalid or expired. Request a new one from POST /api/v1/auth/token.', challenge);
    }
    ctx.user = t;
    return t;
  }

  function authorize(ctx, permission) {
    const user = authenticate(ctx);
    if (!PERMISSIONS[user.role].includes(permission)) {
      throw new HttpError(403, 'Forbidden',
        `You are authenticated as "${user.username}" (role: ${user.role}), but that role lacks the "${permission}" permission. ` +
        'Authentication worked - authorization did not.');
    }
    return user;
  }

  // ---------------------------------------------------------------- handlers: discovery
  function rootInfo(ctx) {
    sendJson(ctx, 200, {
      message: 'Welcome to the Bookshelf Practice API. Start at /api/v1',
      links: { api: { href: PREFIX } },
    });
  }

  function apiIndex(ctx) {
    sendJson(ctx, 200, {
      name: 'Bookshelf Practice API',
      version: '1.0.0',
      documentation: 'See lessons/ in the course folder',
      trainingAccounts: [
        { username: 'reader', password: 'reader123', role: 'reader' },
        { username: 'editor', password: 'editor123', role: 'editor' },
        { username: 'admin', password: 'admin123', role: 'admin' },
      ],
      links: {
        self: { href: PREFIX },
        echo: { href: `${PREFIX}/echo`, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
        token: { href: `${PREFIX}/auth/token`, methods: ['POST'] },
        me: { href: `${PREFIX}/me`, methods: ['GET'] },
        books: { href: `${PREFIX}/books`, methods: ['GET', 'POST'] },
        book: { href: `${PREFIX}/books/{id}`, methods: ['GET', 'PUT', 'PATCH', 'DELETE'], templated: true },
        reviews: { href: `${PREFIX}/books/{id}/reviews`, methods: ['GET', 'POST'], templated: true },
        exports: { href: `${PREFIX}/exports`, methods: ['POST'] },
        webhooks: { href: `${PREFIX}/webhooks`, methods: ['GET', 'POST'] },
        limited: { href: `${PREFIX}/limited`, methods: ['GET'] },
        flaky: { href: `${PREFIX}/flaky`, methods: ['GET'] },
      },
    });
  }

  function echo(ctx) {
    sendJson(ctx, 200, {
      message: 'This is exactly what the server received from you.',
      method: ctx.req.method,
      path: ctx.path,
      query: ctx.query,
      headers: ctx.req.headers,
      body: ctx.body ?? null,
      bodyType: ctx.bodyType || null,
      httpVersion: ctx.req.httpVersion,
    });
  }

  // ---------------------------------------------------------------- handlers: auth
  function issueToken(ctx) {
    const body = requireObjectBody(ctx);
    const errors = [];
    if (typeof body.username !== 'string' || !body.username) errors.push({ field: 'username', message: 'Required string.' });
    if (typeof body.password !== 'string' || !body.password) errors.push({ field: 'password', message: 'Required string.' });
    if (errors.length) throw new HttpError(422, 'Unprocessable Content', 'Both username and password are required.', { errors });
    const user = USERS[body.username];
    if (!user || user.password !== body.password) {
      throw new HttpError(401, 'Unauthorized', 'Invalid username or password.');
    }
    const token = `tok_${crypto.randomBytes(16).toString('hex')}`;
    state.tokens.set(token, {
      username: body.username,
      role: user.role,
      expiresAt: Date.now() + TOKEN_TTL_SECONDS * 1000,
    });
    ctx.user = { username: body.username, role: user.role };
    sendJson(ctx, 200, {
      access_token: token,
      token_type: 'Bearer',
      expires_in: TOKEN_TTL_SECONDS,
      role: user.role,
    }, { 'Cache-Control': 'no-store' });
  }

  function me(ctx) {
    const user = authenticate(ctx);
    sendJson(ctx, 200, {
      username: user.username,
      role: user.role,
      permissions: PERMISSIONS[user.role],
      tokenExpiresAt: new Date(user.expiresAt).toISOString(),
    });
  }

  // ---------------------------------------------------------------- handlers: books
  const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'isbn', 'available'];
  const REQUIRED_BOOK_FIELDS = ['title', 'author', 'year', 'genre'];
  const READ_ONLY_FIELDS = ['id', 'createdAt', 'updatedAt'];

  function validateBook(input, { partial }) {
    const errors = [];
    for (const key of Object.keys(input)) {
      if (!BOOK_FIELDS.includes(key) && !READ_ONLY_FIELDS.includes(key)) {
        errors.push({ field: key, message: `Unknown field. Allowed fields: ${BOOK_FIELDS.join(', ')}.` });
      }
    }
    if (!partial) {
      for (const f of REQUIRED_BOOK_FIELDS) {
        if (input[f] === undefined) errors.push({ field: f, message: 'This field is required.' });
      }
    }
    const thisYear = new Date().getFullYear();
    for (const f of ['title', 'author']) {
      if (input[f] !== undefined && (typeof input[f] !== 'string' || !input[f].trim() || input[f].length > 200)) {
        errors.push({ field: f, message: 'Must be a non-empty string of at most 200 characters.' });
      }
    }
    if (input.year !== undefined && (!Number.isInteger(input.year) || input.year < -3000 || input.year > thisYear)) {
      errors.push({ field: 'year', message: `Must be an integer between -3000 and ${thisYear}.` });
    }
    if (input.genre !== undefined && !GENRES.includes(input.genre)) {
      errors.push({ field: 'genre', message: `Must be one of: ${GENRES.join(', ')}.` });
    }
    if (input.isbn !== undefined && input.isbn !== null && (typeof input.isbn !== 'string' || !input.isbn.trim())) {
      errors.push({ field: 'isbn', message: 'Must be a non-empty string or null.' });
    }
    if (input.available !== undefined && typeof input.available !== 'boolean') {
      errors.push({ field: 'available', message: 'Must be true or false (a JSON boolean, not a string).' });
    }
    if (errors.length) {
      throw new HttpError(422, 'Unprocessable Content',
        'The JSON was well-formed, but some fields failed validation.', { errors });
    }
  }

  function assertIsbnFree(isbn, exceptId) {
    if (!isbn) return;
    const clash = state.books.find((b) => b.isbn && b.isbn.toLowerCase() === isbn.toLowerCase() && b.id !== exceptId);
    if (clash) {
      throw new HttpError(409, 'Conflict',
        `ISBN ${isbn} already belongs to book ${clash.id} ("${clash.title}"). ISBNs must be unique.`);
    }
  }

  function findBook(ctx, raw = ctx.params[0]) {
    const book = /^\d+$/.test(raw) ? state.books.find((b) => b.id === Number(raw)) : undefined;
    if (!book) throw new HttpError(404, 'Not Found', `There is no book with id "${raw}".`);
    return book;
  }

  function checkIfMatch(ctx, resource) {
    const header = ctx.req.headers['if-match'];
    if (!header) return;
    const current = etagOf(resource);
    const candidates = header.split(',').map((s) => s.trim().replace(/^W\//, ''));
    if (!candidates.includes('*') && !candidates.includes(current)) {
      throw new HttpError(412, 'Precondition Failed',
        `The resource has changed since you fetched it (your If-Match: ${header}, current ETag: ${current}). ` +
        'GET it again, re-apply your change, and retry.');
    }
  }

  function parsePositiveInt(value, name, { max } = {}) {
    if (!/^\d+$/.test(value) || Number(value) < 1 || (max && Number(value) > max)) {
      throw new HttpError(400, 'Bad Request',
        `Query parameter "${name}" must be an integer from 1${max ? ` to ${max}` : ' upwards'}; got "${value}".`);
    }
    return Number(value);
  }

  function filterAndSortBooks(q, allowedParams) {
    const unknown = Object.keys(q).filter((k) => !allowedParams.includes(k));
    if (unknown.length) {
      throw new HttpError(400, 'Bad Request',
        `Unknown query parameter(s): ${unknown.join(', ')}. Supported: ${allowedParams.join(', ')}.`);
    }
    let items = state.books.slice();
    if (q.genre !== undefined) {
      if (!GENRES.includes(q.genre)) {
        throw new HttpError(400, 'Bad Request', `Unknown genre "${q.genre}". Valid genres: ${GENRES.join(', ')}.`);
      }
      items = items.filter((b) => b.genre === q.genre);
    }
    if (q.author !== undefined) {
      const a = q.author.toLowerCase();
      items = items.filter((b) => b.author.toLowerCase().includes(a));
    }
    if (q.available !== undefined) {
      if (!['true', 'false'].includes(q.available)) {
        throw new HttpError(400, 'Bad Request', `"available" must be "true" or "false"; got "${q.available}".`);
      }
      items = items.filter((b) => String(b.available) === q.available);
    }
    if (q.q !== undefined) {
      const s = q.q.toLowerCase();
      items = items.filter((b) => b.title.toLowerCase().includes(s) || b.author.toLowerCase().includes(s));
    }
    if (q.year_from !== undefined) items = items.filter((b) => b.year >= Number(q.year_from));
    if (q.year_to !== undefined) items = items.filter((b) => b.year <= Number(q.year_to));
    const sort = q.sort || 'id';
    const desc = sort.startsWith('-');
    const field = desc ? sort.slice(1) : sort;
    if (!['id', 'title', 'author', 'year'].includes(field)) {
      throw new HttpError(400, 'Bad Request',
        `Cannot sort by "${field}". Sortable fields: id, title, author, year (prefix with "-" for descending).`);
    }
    items.sort((a, b) => {
      const av = a[field]; const bv = b[field];
      const cmp = typeof av === 'string' ? av.localeCompare(bv) : av - bv;
      return (desc ? -cmp : cmp) || a.id - b.id;
    });
    return items;
  }

  function listBooks(ctx) {
    const q = ctx.query;
    const items = filterAndSortBooks(q,
      ['genre', 'author', 'available', 'q', 'year_from', 'year_to', 'sort', 'page', 'limit']);
    const page = parsePositiveInt(q.page ?? '1', 'page');
    const limit = parsePositiveInt(q.limit ?? '10', 'limit', { max: 50 });
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const data = items.slice((page - 1) * limit, page * limit);

    const linkFor = (p) => {
      const params = new URLSearchParams({ ...q, page: String(p), limit: String(limit) });
      return `${PREFIX}/books?${params}`;
    };
    const links = {
      self: linkFor(page),
      first: linkFor(1),
      last: linkFor(totalPages),
      prev: page > 1 ? linkFor(Math.min(page - 1, totalPages)) : null,
      next: page < totalPages ? linkFor(page + 1) : null,
    };
    const linkHeader = Object.entries(links)
      .filter(([rel, href]) => href && rel !== 'self')
      .map(([rel, href]) => `<${href}>; rel="${rel}"`).join(', ');
    const headers = { 'X-Total-Count': String(total), Link: linkHeader };

    if (ctx.responseType === 'text/csv') {
      return sendText(ctx, 200, toCsv(data), 'text/csv', headers);
    }
    sendJson(ctx, 200, { data, meta: { page, limit, total, totalPages }, links }, headers);
  }

  function toCsv(rows) {
    const cols = ['id', 'title', 'author', 'year', 'genre', 'isbn', 'available'];
    const esc = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
  }

  function getBook(ctx) {
    const book = findBook(ctx);
    const etag = etagOf(book);
    const inm = ctx.req.headers['if-none-match'];
    const headers = { ETag: etag, 'Cache-Control': 'no-cache', 'Last-Modified': new Date(book.updatedAt).toUTCString() };
    if (inm && inm.split(',').map((s) => s.trim().replace(/^W\//, '')).includes(etag)) {
      ctx.res.writeHead(304, headers);
      return ctx.res.end();
    }
    sendJson(ctx, 200, book, headers);
  }

  function createBook(ctx) {
    authorize(ctx, 'books:write');
    const idemKey = ctx.req.headers['idempotency-key'];
    const bodyHash = hash(ctx.rawBody || '');
    if (idemKey) {
      const prev = state.idempotency.get(idemKey);
      if (prev) {
        if (prev.bodyHash !== bodyHash) {
          throw new HttpError(422, 'Unprocessable Content',
            `Idempotency-Key "${idemKey}" was already used with a different request body. Use a new key for a new request.`);
        }
        ctx.meta.replayed = true;
        return sendJson(ctx, prev.status, prev.body, { ...prev.headers, 'Idempotent-Replayed': 'true' });
      }
    }
    const input = requireObjectBody(ctx);
    validateBook(input, { partial: false });
    assertIsbnFree(input.isbn);
    const now = new Date().toISOString();
    const book = {
      id: state.nextBookId++,
      title: input.title.trim(),
      author: input.author.trim(),
      year: input.year,
      genre: input.genre,
      isbn: input.isbn ?? null,
      available: input.available ?? true,
      createdAt: now,
      updatedAt: now,
    };
    state.books.push(book);
    const headers = { Location: `${PREFIX}/books/${book.id}`, ETag: etagOf(book) };
    if (idemKey) state.idempotency.set(idemKey, { bodyHash, status: 201, body: { ...book }, headers });
    emitEvent('book.created', { book });
    sendJson(ctx, 201, book, headers);
  }

  function replaceBook(ctx) {
    authorize(ctx, 'books:write');
    const book = findBook(ctx);
    checkIfMatch(ctx, book);
    const input = requireObjectBody(ctx);
    validateBook(input, { partial: false });
    assertIsbnFree(input.isbn, book.id);
    Object.assign(book, {
      title: input.title.trim(),
      author: input.author.trim(),
      year: input.year,
      genre: input.genre,
      isbn: input.isbn ?? null,
      available: input.available ?? true,
      updatedAt: new Date().toISOString(),
    });
    emitEvent('book.updated', { book });
    sendJson(ctx, 200, book, { ETag: etagOf(book) });
  }

  function patchBook(ctx) {
    authorize(ctx, 'books:write');
    const book = findBook(ctx);
    checkIfMatch(ctx, book);
    const input = requireObjectBody(ctx);
    validateBook(input, { partial: true });
    if (input.isbn) assertIsbnFree(input.isbn, book.id);
    for (const f of BOOK_FIELDS) {
      if (input[f] !== undefined) book[f] = typeof input[f] === 'string' ? input[f].trim() : input[f];
    }
    book.updatedAt = new Date().toISOString();
    emitEvent('book.updated', { book });
    sendJson(ctx, 200, book, { ETag: etagOf(book) });
  }

  function deleteBook(ctx) {
    authorize(ctx, 'books:delete');
    const book = findBook(ctx);
    checkIfMatch(ctx, book);
    state.books = state.books.filter((b) => b.id !== book.id);
    state.reviews = state.reviews.filter((r) => r.bookId !== book.id);
    emitEvent('book.deleted', { book: { id: book.id } });
    ctx.res.writeHead(204);
    ctx.res.end();
  }

  // ---------------------------------------------------------------- handlers: reviews (nested resource)
  function listReviews(ctx) {
    const book = findBook(ctx);
    const data = state.reviews.filter((r) => r.bookId === book.id);
    sendJson(ctx, 200, { data, meta: { total: data.length } });
  }

  function createReview(ctx) {
    const user = authorize(ctx, 'reviews:write');
    const book = findBook(ctx);
    const input = requireObjectBody(ctx);
    const errors = [];
    for (const k of Object.keys(input)) {
      if (!['rating', 'comment'].includes(k)) errors.push({ field: k, message: 'Unknown field. Allowed: rating, comment.' });
    }
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
      errors.push({ field: 'rating', message: 'Required. Must be an integer from 1 to 5.' });
    }
    if (input.comment !== undefined && (typeof input.comment !== 'string' || input.comment.length > 1000)) {
      errors.push({ field: 'comment', message: 'Must be a string of at most 1000 characters.' });
    }
    if (errors.length) throw new HttpError(422, 'Unprocessable Content', 'Review validation failed.', { errors });
    const review = {
      id: state.nextReviewId++,
      bookId: book.id,
      rating: input.rating,
      comment: input.comment ?? '',
      author: user.username,
      createdAt: new Date().toISOString(),
    };
    state.reviews.push(review);
    sendJson(ctx, 201, review, { Location: `${PREFIX}/books/${book.id}/reviews/${review.id}` });
  }

  function getReview(ctx) {
    const book = findBook(ctx);
    const review = state.reviews.find((r) => r.bookId === book.id && String(r.id) === ctx.params[1]);
    if (!review) throw new HttpError(404, 'Not Found', `Book ${book.id} has no review with id "${ctx.params[1]}".`);
    sendJson(ctx, 200, review);
  }

  // ---------------------------------------------------------------- handlers: resilience demos
  function limited(ctx) {
    const key = clientKey(ctx);
    const now = Date.now();
    let w = state.rate.get(key);
    if (!w || now >= w.resetAt) {
      w = { count: 0, resetAt: now + RATE_WINDOW_MS };
      state.rate.set(key, w);
    }
    w.count++;
    const resetSec = Math.max(1, Math.ceil((w.resetAt - now) / 1000));
    const headers = {
      'X-RateLimit-Limit': String(RATE_LIMIT),
      'X-RateLimit-Remaining': String(Math.max(0, RATE_LIMIT - w.count)),
      'X-RateLimit-Reset': String(resetSec),
    };
    if (w.count > RATE_LIMIT) {
      throw new HttpError(429, 'Too Many Requests',
        `Rate limit of ${RATE_LIMIT} requests per ${RATE_WINDOW_MS / 1000}s exceeded. Retry after ${resetSec}s.`,
        { headers: { ...headers, 'Retry-After': String(resetSec) } });
    }
    sendJson(ctx, 200, { message: 'You got through!', remaining: RATE_LIMIT - w.count }, headers);
  }

  function flaky(ctx) {
    const key = clientKey(ctx);
    let f = state.flaky.get(key);
    if (!f || Date.now() - f.startedAt > 60_000) {
      f = { attempts: 0, startedAt: Date.now() };
      state.flaky.set(key, f);
    }
    f.attempts++;
    if (f.attempts <= FLAKY_FAILURES) {
      throw new HttpError(503, 'Service Unavailable',
        `Temporary failure (attempt ${f.attempts}). This is transient: wait for Retry-After seconds and try again.`,
        { headers: { 'Retry-After': '1' } });
    }
    state.flaky.delete(key);
    sendJson(ctx, 200, { message: 'Success! Retrying a transient failure worked.', attempts: f.attempts });
  }

  // ---------------------------------------------------------------- handlers: async jobs
  function jobView(job) {
    const elapsed = Date.now() - job.createdAt;
    const status = elapsed < 1000 ? 'pending' : elapsed < JOB_DURATION_MS ? 'running' : 'completed';
    const view = {
      id: job.id,
      type: 'export',
      status,
      progress: Math.min(100, Math.round((elapsed / JOB_DURATION_MS) * 100)),
      createdAt: new Date(job.createdAt).toISOString(),
      links: { self: `${PREFIX}/jobs/${job.id}` },
    };
    if (status === 'completed') view.links.result = `${PREFIX}/exports/${job.id}`;
    return view;
  }

  function createExport(ctx) {
    authorize(ctx, 'exports:create');
    const input = ctx.body === undefined ? {} : requireObjectBody(ctx);
    const format = input.format ?? 'json';
    if (!['json', 'csv'].includes(format)) {
      throw new HttpError(422, 'Unprocessable Content', 'Validation failed.',
        { errors: [{ field: 'format', message: 'Must be "json" or "csv".' }] });
    }
    if (input.genre !== undefined && !GENRES.includes(input.genre)) {
      throw new HttpError(422, 'Unprocessable Content', 'Validation failed.',
        { errors: [{ field: 'genre', message: `Must be one of: ${GENRES.join(', ')}.` }] });
    }
    const id = `job_${state.nextJobId++}`;
    const snapshot = state.books.filter((b) => !input.genre || b.genre === input.genre).map((b) => ({ ...b }));
    const job = { id, format, createdAt: Date.now(), snapshot, owner: ctx.user.username };
    state.jobs.set(id, job);
    sendJson(ctx, 202, jobView(job), { Location: `${PREFIX}/jobs/${id}`, 'Retry-After': '1' });
  }

  function findJob(id) {
    const job = state.jobs.get(id);
    if (!job) throw new HttpError(404, 'Not Found', `There is no job "${id}".`);
    return job;
  }

  function getJob(ctx) {
    const job = findJob(ctx.params[0]);
    const view = jobView(job);
    const headers = view.status === 'completed' ? {} : { 'Retry-After': '1' };
    sendJson(ctx, 200, view, headers);
  }

  function getExport(ctx) {
    const job = findJob(ctx.params[0]);
    if (jobView(job).status !== 'completed') {
      throw new HttpError(409, 'Conflict', `Export ${job.id} is not ready yet. Poll ${PREFIX}/jobs/${job.id} until status is "completed".`);
    }
    if (job.format === 'csv') return sendText(ctx, 200, toCsv(job.snapshot), 'text/csv');
    sendJson(ctx, 200, { data: job.snapshot, meta: { total: job.snapshot.length } });
  }

  // ---------------------------------------------------------------- handlers: webhooks
  const EVENT_TYPES = ['book.created', 'book.updated', 'book.deleted'];

  function publicWebhook(w, includeSecret = false) {
    const out = { id: w.id, url: w.url, events: w.events, createdAt: w.createdAt, links: { self: `${PREFIX}/webhooks/${w.id}`, deliveries: `${PREFIX}/webhooks/${w.id}/deliveries` } };
    if (includeSecret) out.secret = w.secret;
    return out;
  }

  function createWebhook(ctx) {
    authorize(ctx, 'webhooks:manage');
    const input = requireObjectBody(ctx);
    const errors = [];
    let parsed;
    try { parsed = new URL(input.url); } catch { /* handled below */ }
    if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) {
      errors.push({ field: 'url', message: 'Required. Must be an absolute http(s) URL, e.g. http://localhost:5050/webhooks.' });
    }
    if (!Array.isArray(input.events) || !input.events.length || input.events.some((e) => !EVENT_TYPES.includes(e))) {
      errors.push({ field: 'events', message: `Required non-empty array. Allowed: ${EVENT_TYPES.join(', ')}.` });
    }
    if (input.secret !== undefined && (typeof input.secret !== 'string' || input.secret.length < 16)) {
      errors.push({ field: 'secret', message: 'Optional, but if provided must be a string of at least 16 characters.' });
    }
    if (errors.length) throw new HttpError(422, 'Unprocessable Content', 'Webhook validation failed.', { errors });
    const w = {
      id: `wh_${state.nextWebhookId++}`,
      url: input.url,
      events: input.events,
      secret: input.secret || `whsec_${crypto.randomBytes(18).toString('hex')}`,
      owner: ctx.user.username,
      createdAt: new Date().toISOString(),
    };
    state.webhooks.set(w.id, w);
    sendJson(ctx, 201, publicWebhook(w, true), { Location: `${PREFIX}/webhooks/${w.id}` });
  }

  function listWebhooks(ctx) {
    authorize(ctx, 'webhooks:manage');
    sendJson(ctx, 200, { data: [...state.webhooks.values()].map((w) => publicWebhook(w)) });
  }

  function findWebhook(id) {
    const w = state.webhooks.get(id);
    if (!w) throw new HttpError(404, 'Not Found', `There is no webhook "${id}".`);
    return w;
  }

  function getWebhook(ctx) {
    authorize(ctx, 'webhooks:manage');
    sendJson(ctx, 200, publicWebhook(findWebhook(ctx.params[0])));
  }

  function deleteWebhook(ctx) {
    authorize(ctx, 'webhooks:manage');
    const w = findWebhook(ctx.params[0]);
    state.webhooks.delete(w.id);
    ctx.res.writeHead(204);
    ctx.res.end();
  }

  function testWebhook(ctx) {
    authorize(ctx, 'webhooks:manage');
    const w = findWebhook(ctx.params[0]);
    const event = makeEvent('ping', { message: 'Hello from the Bookshelf API!' });
    deliver(w, event);
    sendJson(ctx, 202, { message: 'Ping event queued for delivery.', eventId: event.id, links: { deliveries: `${PREFIX}/webhooks/${w.id}/deliveries` } });
  }

  function listDeliveries(ctx) {
    authorize(ctx, 'webhooks:manage');
    const w = findWebhook(ctx.params[0]);
    sendJson(ctx, 200, { data: state.deliveries.filter((d) => d.webhookId === w.id) });
  }

  function makeEvent(type, data) {
    return { id: `evt_${crypto.randomBytes(8).toString('hex')}`, type, createdAt: new Date().toISOString(), data };
  }

  function emitEvent(type, data) {
    const event = makeEvent(type, data);
    for (const w of state.webhooks.values()) {
      if (w.events.includes(type)) deliver(w, event);
    }
  }

  /** Signs and POSTs an event, retrying with backoff (1s, 2s) on failure. */
  function deliver(webhook, event, attempt = 1) {
    const body = JSON.stringify(event);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = crypto.createHmac('sha256', webhook.secret).update(`${event.id}.${timestamp}.${body}`).digest('hex');
    const record = { webhookId: webhook.id, eventId: event.id, type: event.type, attempt, time: new Date().toISOString(), status: null, error: null };
    state.deliveries.push(record);
    const retry = () => {
      if (attempt < 3 && state.webhooks.has(webhook.id)) {
        setTimeout(() => deliver(webhook, event, attempt + 1), attempt * 1000).unref();
      }
    };
    fetch(webhook.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Bookshelf-Webhooks/1.0',
        'Webhook-Id': event.id,
        'Webhook-Timestamp': timestamp,
        'Webhook-Signature': `v1=${signature}`,
      },
      body,
      signal: AbortSignal.timeout(5000),
    }).then((r) => {
      record.status = r.status;
      if (!r.ok) retry();
    }).catch((err) => {
      record.error = err.cause?.code || err.message;
      retry();
    });
  }

  // ---------------------------------------------------------------- handlers: versioning demo
  function legacyListBooks(ctx) {
    // v0: the "old" API - a bare array, no pagination. Deprecated in favour of v1.
    const data = state.books.map((b) => ({ id: b.id, name: b.title, writer: b.author, year: b.year }));
    sendJson(ctx, 200, data, {
      Deprecation: V0_DEPRECATED_AT,
      Sunset: V0_SUNSET,
      Link: `<${PREFIX}/books>; rel="successor-version"`,
      Warning: '299 - "API v0 is deprecated; migrate to /api/v1"',
    });
  }

  function v2Representation(b) {
    return {
      id: b.id,
      title: b.title,
      author: { name: b.author },
      publishedYear: b.year,
      genre: b.genre,
      isbn: b.isbn,
      availability: b.available ? 'available' : 'checked_out',
      _links: {
        self: { href: `/api/v2/books/${b.id}` },
        reviews: { href: `${PREFIX}/books/${b.id}/reviews` },
      },
    };
  }

  function v2ListBooks(ctx) {
    const q = ctx.query;
    const unknown = Object.keys(q).filter((k) => !['limit', 'cursor', 'genre'].includes(k));
    if (unknown.length) throw new HttpError(400, 'Bad Request', `Unknown query parameter(s): ${unknown.join(', ')}. v2 supports: limit, cursor, genre.`);
    const limit = parsePositiveInt(q.limit ?? '10', 'limit', { max: 50 });
    let afterId = 0;
    if (q.cursor) {
      try {
        afterId = JSON.parse(Buffer.from(q.cursor, 'base64url').toString('utf8')).after;
        if (!Number.isInteger(afterId)) throw new Error('bad');
      } catch {
        throw new HttpError(400, 'Bad Request', 'Invalid cursor. Use the exact "nextCursor" value from a previous response.');
      }
    }
    let items = state.books.slice().sort((a, b) => a.id - b.id);
    if (q.genre) items = items.filter((b) => b.genre === q.genre);
    items = items.filter((b) => b.id > afterId);
    const page = items.slice(0, limit);
    const hasMore = items.length > limit;
    const nextCursor = hasMore ? Buffer.from(JSON.stringify({ after: page[page.length - 1].id })).toString('base64url') : null;
    const next = nextCursor ? `/api/v2/books?${new URLSearchParams({ ...q, cursor: nextCursor })}` : null;
    sendJson(ctx, 200, {
      data: page.map(v2Representation),
      page: { limit, hasMore, nextCursor },
      _links: { self: { href: ctx.req.url }, next: next ? { href: next } : null },
    });
  }

  function v2GetBook(ctx) {
    sendJson(ctx, 200, v2Representation(findBook(ctx)));
  }

  // ---------------------------------------------------------------- handlers: grader
  function trainerLog(ctx) {
    const since = Number(ctx.query.since || 0);
    sendJson(ctx, 200, { data: state.log.filter((e) => e.seq > since), deliveries: state.deliveries });
  }
  function trainerClearLog(ctx) {
    state.log = [];
    ctx.res.writeHead(204);
    ctx.res.end();
  }
  function trainerReset(ctx) {
    reset();
    sendJson(ctx, 200, { message: 'Practice API data and request log reset to the initial seed.' });
  }

  return server;
}

module.exports = { createPracticeApi };

if (require.main === module) {
  const port = Number(process.env.PRACTICE_API_PORT || 4000);
  const server = createPracticeApi();
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\nPort ${port} is already in use - is the practice API already running in another terminal?`);
      console.error('Either use that one, or stop it (Ctrl+C in its terminal) and try again.\n');
      process.exit(1);
    }
    throw err;
  });
  server.listen(port, () => {
    console.log(`
  \x1b[1mBookshelf Practice API\x1b[0m running at \x1b[36mhttp://localhost:${port}/api/v1\x1b[0m

  Training accounts:  reader / reader123   editor / editor123   admin / admin123
  Every request you make is printed below (and recorded for the grader).
  Press Ctrl+C to stop.  Reset data any time with:  npm run reset
`);
  });
}
