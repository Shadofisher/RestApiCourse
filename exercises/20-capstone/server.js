'use strict';
/**
 * ============================================================================
 *  CAPSTONE: Library Lending API
 * ============================================================================
 *  Full specification: lessons/20-capstone.md  (also in the course app, module 20)
 *  Acceptance tests:   exercises/20-capstone/acceptance.test.js
 *  Grade:              npm run check -- 20
 *  Run by hand:        npm run capstone   -> http://localhost:5300
 *
 *  This skeleton gives you the plumbing (router, JSON helpers, errors).
 *  The design and the domain logic are yours. Reuse anything you wrote
 *  in the Tasks API; that is what real engineers do.
 *
 *  createApp(options)
 *    options.apiKey  the librarian key (default 'librarian-key')
 *    options.now     () => milliseconds. ALWAYS use this instead of Date.now(),
 *                    so the tests can move time forward to make loans overdue.
 * ============================================================================
 */
const http = require('node:http');
const crypto = require('node:crypto');

class HttpError extends Error {
  constructor(status, title, detail, extra = {}) {
    super(detail);
    Object.assign(this, { status, title, detail, headers: extra.headers || {}, errors: extra.errors });
  }
}

function createApp(options = {}) {
  const apiKey = options.apiKey || 'librarian-key';
  const now = options.now || (() => Date.now());
  const db = { books: new Map(), members: new Map(), loans: new Map(), ids: { book: 1, member: 1, loan: 1 } };

  const routes = [];
  /** route('GET', '/books/:id', handler, { auth: true }) */
  const route = (method, pattern, handler, { auth = false } = {}) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, handler, auth });
  };

  route('GET', '/health', (c) => send(c, 200, { status: 'ok' }));
  // TODO: register every endpoint from the specification, e.g.
  // route('GET', '/books', listBooks);
  // route('POST', '/books', createBook, { auth: true });
  // ...

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const c = { req, res, path: url.pathname, query: Object.fromEntries(url.searchParams), params: {}, body: undefined };
    try {
      const candidates = routes.filter((r) => r.re.test(c.path));
      if (!candidates.length) throw new HttpError(404, 'Not Found', `No resource at ${c.path}.`);
      const match = candidates.find((r) => r.method === req.method);
      if (!match) throw new HttpError(405, 'Method Not Allowed', `${req.method} not allowed.`, { headers: { Allow: candidates.map((r) => r.method).join(', ') } });
      // TODO: if (match.auth) check the X-API-Key header (constant-time compare) -> 401 + WWW-Authenticate
      const m = match.re.exec(c.path);
      match.keys.forEach((k, i) => { c.params[k] = decodeURIComponent(m[i + 1]); });
      // TODO: read and validate the JSON body for POST/PATCH (400, 415, 413...)
      await match.handler(c);
    } catch (err) {
      if (err instanceof HttpError) return problem(c, err);
      console.error(err);
      problem(c, new HttpError(500, 'Internal Server Error', 'Unexpected error.'));
    }
  });

  function send(c, status, data, headers = {}) {
    c.res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
    c.res.end(JSON.stringify(data));
  }

  function problem(c, err) {
    const p = { type: 'about:blank', title: err.title, status: err.status, detail: err.detail, instance: c.path };
    if (err.errors) p.errors = err.errors;
    c.res.writeHead(err.status, { 'Content-Type': 'application/problem+json; charset=utf-8', ...err.headers });
    c.res.end(JSON.stringify(p));
  }

  // TODO: your handlers and domain logic (books, members, loans, business rules)

  return server;
}

module.exports = { createApp };

if (require.main === module) {
  const port = Number(process.env.CAPSTONE_PORT || 5300);
  createApp().listen(port, () => console.log(`Library Lending API on http://localhost:${port}`));
}
