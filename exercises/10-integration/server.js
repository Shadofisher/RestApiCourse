'use strict';
/**
 * ============================================================================
 *  MODULE 10 PROJECT: Book Finder - using endpoints in a real application
 * ============================================================================
 *  The Book Finder web page (public/) is finished. It needs a BACKEND: a
 *  "backend-for-frontend" (BFF) that sits between the browser and the
 *  Bookshelf API. The browser only ever calls YOUR endpoints:
 *
 *    GET  /app/books?search=&genre=&page=   search results for the grid
 *    GET  /app/books/:id                    one book + its reviews + average rating
 *    POST /app/books/:id/reviews            post a review (needs a token: the BFF has it)
 *
 *  Your BFF calls the Bookshelf endpoints, shapes the data for the UI, keeps
 *  the service-account token secret, caches popular searches and turns
 *  upstream failures into friendly errors.
 *
 *  Run:    npm start           (in one terminal: course + practice API)
 *          npm run book-finder (in another)  ->  open http://localhost:5100
 *  Grade:  npm run check -- 10
 * ============================================================================
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const PAGE_SIZE = 12;

/** Thrown by call() when the upstream API fails. status 0 = could not connect at all. */
class UpstreamError extends Error {
  constructor(status, body) { super(`Upstream ${status}`); this.status = status; this.body = body; }
}

function createBff(options = {}) {
  const upstream = (options.upstream || process.env.BOOKSHELF_URL || 'http://localhost:4000').replace(/\/$/, '');
  const serviceUser = options.serviceUser || 'reader';         // the BFF's own account: NEVER sent to the browser
  const servicePassword = options.servicePassword || 'reader123';
  const cacheTtlMs = options.cacheTtlMs ?? 30_000;
  const cache = new Map();
  let token = null; // { value, expiresAt }

  /**
   * Calls a Bookshelf endpoint and returns the parsed JSON body.
   *   await call('GET', '/books?limit=12')
   *   await call('POST', '/books/3/reviews', { body: {...}, auth: true })
   * Provided for you. Read it: this is the "client layer" from module 9.
   */
  async function call(method, p, { body, auth = false } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) headers.Authorization = `Bearer ${await serviceToken()}`;
    let res;
    try {
      res = await fetch(`${upstream}/api/v1${p}`, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new UpstreamError(0, null); // connection refused, DNS failure, timeout...
    }
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new UpstreamError(res.status, data);
    return data;
  }

  /**
   * TODO 1: return a valid bearer token for the service account.
   *  - If `token` exists and expires more than 60 seconds from now, reuse it (do NOT log in on every request!)
   *  - Otherwise POST /auth/token with { username: serviceUser, password: servicePassword }
   *    and remember { value: access_token, expiresAt: Date.now() + expires_in * 1000 }.
   */
  async function serviceToken() {
    throw new Error('serviceToken not implemented');
  }

  /**
   * TODO 2: GET /app/books  ->  search the Bookshelf API and SHAPE the result for the UI.
   *  query is e.g. { search: 'asimov', genre: 'sci-fi', page: '2' } (all optional).
   *  - Map to the upstream endpoint: GET /books?q=<search>&genre=<genre>&page=<page>&limit=12
   *  - Return { data, cache } where data is:
   *      { items: [ { id, title, author, year, genre, available, label: "Dune (1965)" } ],
   *        page, totalPages, total }
   *    Only those item fields: the UI does not need isbn, createdAt, etc.
   *  - Cache: keep results per query string for cacheTtlMs. Return cache: 'HIT' or 'MISS'
   *    (it is sent to the browser as the X-Cache header).
   */
  async function searchBooks(query) {
    throw new Error('searchBooks not implemented');
  }

  /**
   * TODO 3: GET /app/books/:id  ->  combine TWO endpoints into one response.
   *  - Call GET /books/{id} and GET /books/{id}/reviews IN PARALLEL (Promise.all)
   *  - Return { book: <same shape as a search item>, reviews: [ { id, rating, comment, author, createdAt } ],
   *             reviewCount, averageRating }   averageRating: rounded to 1 decimal, or null if no reviews
   */
  async function bookDetail(id) {
    throw new Error('bookDetail not implemented');
  }

  /**
   * TODO 4: POST /app/books/:id/reviews  ->  forward the review using the SERVICE token.
   *  - input is the parsed browser body { rating, comment }
   *  - call('POST', `/books/${id}/reviews`, { body: { rating, comment }, auth: true })
   *  - return the created review { id, rating, comment, author, createdAt }
   *  - clear the search cache (data changed)
   */
  async function postReview(id, input) {
    throw new Error('postReview not implemented');
  }

  // ---------------------------------------------------------------------------
  // HTTP plumbing (provided) + error mapping (TODO 5)
  // ---------------------------------------------------------------------------
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, data, headers = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
      res.end(JSON.stringify(data));
    };
    try {
      let m;
      if (req.method === 'GET' && url.pathname === '/app/books') {
        const { data, cache: c } = await searchBooks(Object.fromEntries(url.searchParams));
        return send(200, data, { 'X-Cache': c });
      }
      if (req.method === 'GET' && (m = /^\/app\/books\/([^/]+)$/.exec(url.pathname))) {
        return send(200, await bookDetail(m[1]));
      }
      if (req.method === 'POST' && (m = /^\/app\/books\/([^/]+)\/reviews$/.exec(url.pathname))) {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        let input;
        try { input = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return send(400, { error: 'Invalid JSON' }); }
        return send(201, await postReview(m[1], input));
      }
      if (req.method === 'GET' && !url.pathname.startsWith('/app/')) {
        const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname).replace(/^([/\\])+/, ''));
        if (file.startsWith(PUBLIC) && fs.existsSync(file) && fs.statSync(file).isFile()) {
          res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
          return fs.createReadStream(file).pipe(res);
        }
      }
      send(404, { error: 'Not found' });
    } catch (err) {
      /**
       * TODO 5: translate upstream failures into YOUR API's error contract ({ error, fields? }):
       *   UpstreamError status 0        -> 502 { error: 'The Bookshelf service is unavailable...' }
       *   UpstreamError status 404      -> 404 { error: 'Book not found' }
       *   UpstreamError status 400/422  -> same status, { error: <upstream detail>, fields: [<field names from errors[]>] }
       *   any other UpstreamError       -> 502
       *   anything else                 -> 500 { error: 'Internal error' }  (log it with console.error)
       */
      if (/not implemented/.test(err.message)) return send(501, { error: err.message });
      console.error(err);
      send(500, { error: 'Internal error' });
    }
  });
}

module.exports = { createBff };

if (require.main === module) {
  const port = Number(process.env.BFF_PORT || 5100);
  createBff().listen(port, () => {
    console.log(`Book Finder running on http://localhost:${port}  (needs the practice API on :4000)`);
  });
}
