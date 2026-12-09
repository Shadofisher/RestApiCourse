'use strict';
/**
 * Graded work for every module.
 *
 *  - missions: hands-on tasks against the Practice API. The grader reads the API's
 *    request log and checks that you really sent the right requests.
 *  - tests:    coding projects graded by automated test suites (node:test).
 *  - mutation: module 14 - YOUR tests are graded against correct and buggy APIs.
 */

const B = '/api/v1';
const isBookPath = (p) => /^\/api\/v1\/books\/\d+$/.test(p);
const hdr = (e, name) => e.headers[name.toLowerCase()];
const any = (log, fn) => log.some(fn);
const call = (method, path, status) => (e) =>
  e.method === method &&
  (path instanceof RegExp ? path.test(e.path) : e.path === path) &&
  (status === undefined || e.status === status);

/** /api/v1/books/12/reviews/3 -> /api/v1/books/{id}/reviews/{id} */
const endpointTemplate = (p) => p.replace(/\/(\d+|job_\w+|wh_\w+)(?=\/|$)/g, '/{id}').replace(/\/$/, '');

const TASKS = (n) => `exercises/tasks-api/tests/level${n}.test.js`;
const tasksLevels = (from, to) => {
  const out = [];
  for (let i = from; i <= to; i++) out.push({ id: `L${i}`, title: `Tasks API - level ${i}`, file: TASKS(i) });
  return out;
};

module.exports = {
  '01': {
    title: 'The basics: the web, clients, servers, JSON and APIs',
    missions: [
      { id: '01.1', title: 'Discover the API: GET /api/v1 (the API index)',
        hint: "curl http://localhost:4000/api/v1",
        check: (log) => any(log, call('GET', /^\/api\/v1\/?$/, 200)) },
      { id: '01.2', title: 'Fetch a collection resource: GET /api/v1/books',
        hint: 'curl http://localhost:4000/api/v1/books',
        check: (log) => any(log, call('GET', `${B}/books`, 200)) },
      { id: '01.3', title: 'Follow a link: fetch one book by its URI (GET /api/v1/books/{id})',
        hint: 'curl http://localhost:4000/api/v1/books/3',
        check: (log) => any(log, (e) => e.method === 'GET' && isBookPath(e.path) && e.status === 200) },
    ],
  },

  '02': {
    title: 'Anatomy of an HTTP request and response',
    missions: [
      { id: '02.1', title: 'GET /api/v1/echo with a query parameter called "name"',
        hint: 'curl "http://localhost:4000/api/v1/echo?name=Ada"',
        check: (log) => any(log, (e) => e.method === 'GET' && e.path === `${B}/echo` && e.query.name) },
      { id: '02.2', title: 'POST a JSON body containing a "language" key to /api/v1/echo',
        hint: `curl -X POST http://localhost:4000/api/v1/echo -H "Content-Type: application/json" -d '{"language":"JavaScript"}'`,
        check: (log) => any(log, (e) => e.method === 'POST' && e.path === `${B}/echo` && e.body && typeof e.body === 'object' && 'language' in e.body) },
      { id: '02.3', title: 'Send a custom header X-Trainee to /api/v1/echo',
        hint: 'curl http://localhost:4000/api/v1/echo -H "X-Trainee: your-name"',
        check: (log) => any(log, (e) => e.path === `${B}/echo` && hdr(e, 'x-trainee')) },
      { id: '02.4', title: 'Send a PATCH request to /api/v1/echo (any body)',
        hint: `curl -X PATCH http://localhost:4000/api/v1/echo -H "Content-Type: application/json" -d '{"x":1}'`,
        check: (log) => any(log, call('PATCH', `${B}/echo`)) },
      { id: '02.5', title: 'Send a plain-text body to /api/v1/echo and see bodyType "text"',
        hint: `curl -X POST http://localhost:4000/api/v1/echo -H "Content-Type: text/plain" -d 'hello'`,
        check: (log) => any(log, (e) => e.method !== 'GET' && e.path === `${B}/echo` && typeof e.body === 'string' && e.status === 200) },
    ],
  },

  '03': {
    title: 'Endpoints: what they are and how they are used',
    missions: [
      { id: '03.1', title: 'Successfully call 5 DIFFERENT endpoints (method + path template)',
        hint: 'GET /api/v1, GET /api/v1/books, GET /api/v1/books/{id}, GET /api/v1/books/{id}/reviews, GET /api/v2/books ... use the Endpoint Explorer.',
        check: (log) => new Set(log.filter((e) => e.status >= 200 && e.status < 300 && e.method !== 'OPTIONS')
          .map((e) => `${e.method} ${endpointTemplate(e.path)}`)).size >= 5 },
      { id: '03.2', title: 'Use a path parameter on a nested endpoint: GET /api/v1/books/{id}/reviews',
        check: (log) => any(log, call('GET', /^\/api\/v1\/books\/\d+\/reviews$/, 200)) },
      { id: '03.3', title: 'Use TWO path parameters: GET /api/v1/books/{id}/reviews/{reviewId}',
        hint: 'Book 3 has reviews 1 and 2: /api/v1/books/3/reviews/1',
        check: (log) => any(log, call('GET', /^\/api\/v1\/books\/\d+\/reviews\/\d+$/, 200)) },
      { id: '03.4', title: 'Same endpoint, different query parameters: call GET /api/v1/books with 2 different query strings',
        check: (log) => new Set(log.filter((e) => call('GET', `${B}/books`, 200)(e) && Object.keys(e.query).length)
          .map((e) => JSON.stringify(e.query))).size >= 2 },
      { id: '03.5', title: 'Tell "no such endpoint" (404) from "endpoint exists, wrong method" (405)',
        check: (log) => any(log, (e) => e.status === 404 && e.path.startsWith('/api/')) && any(log, (e) => e.status === 405) },
    ],
  },

  '04': {
    title: 'Resources, URIs and methods (CRUD)',
    missions: [
      { id: '04.1', title: 'Get a token as editor (POST /api/v1/auth/token -> 200)',
        hint: 'See "Getting a token" in the lesson.',
        check: (log) => any(log, (e) => call('POST', `${B}/auth/token`, 200)(e) && ['editor', 'admin'].includes(e.user)) },
      { id: '04.2', title: 'Create a book (POST /api/v1/books -> 201 Created)',
        check: (log) => any(log, call('POST', `${B}/books`, 201)) },
      { id: '04.3', title: 'Partially update a book (PATCH /api/v1/books/{id} -> 200)',
        check: (log) => any(log, (e) => e.method === 'PATCH' && isBookPath(e.path) && e.status === 200) },
      { id: '04.4', title: 'Replace a book (PUT /api/v1/books/{id} -> 200)',
        check: (log) => any(log, (e) => e.method === 'PUT' && isBookPath(e.path) && e.status === 200) },
      { id: '04.5', title: 'Prove DELETE is idempotent: delete the same book twice (204, then 404)',
        hint: 'You need an admin token for DELETE.',
        check: (log) => log.some((first) => first.method === 'DELETE' && isBookPath(first.path) && first.status === 204 &&
          log.some((second) => second.seq > first.seq && second.method === 'DELETE' && second.path === first.path && second.status === 404)) },
      { id: '04.6', title: 'Create a nested resource: POST a review to /api/v1/books/{id}/reviews -> 201',
        check: (log) => any(log, call('POST', /^\/api\/v1\/books\/\d+\/reviews$/, 201)) },
    ],
  },

  '05': {
    title: 'Status codes and error handling',
    missions: [
      ['400', 'Send malformed JSON (or a bad query parameter)'],
      ['401', 'Call a protected endpoint without a token'],
      ['403', 'Try to DELETE a book as "reader" or "editor"'],
      ['404', 'Request a book that does not exist'],
      ['405', 'Use a method the resource does not support (e.g. DELETE /api/v1/books)'],
      ['409', 'Create a book with an ISBN that already exists'],
      ['415', 'POST a book without Content-Type: application/json'],
      ['422', 'POST a book that fails validation (e.g. year "nineteen")'],
    ].map(([code, title]) => ({
      id: `05.${code}`,
      title: `Status bingo ${code}: ${title}`,
      check: (log) => any(log, (e) => e.status === Number(code) && e.path.startsWith('/api/v1') && !e.path.startsWith(`${B}/echo`)),
    })),
  },

  '06': {
    title: 'Headers and content negotiation',
    missions: [
      { id: '06.1', title: 'Ask for CSV: GET /api/v1/books with Accept: text/csv',
        check: (log) => any(log, (e) => call('GET', `${B}/books`, 200)(e) && e.responseType.startsWith('text/csv')) },
      { id: '06.2', title: 'Ask for a format the server cannot produce (406 Not Acceptable)',
        check: (log) => any(log, (e) => e.status === 406) },
      { id: '06.3', title: 'Send a HEAD request to a book or the collection',
        check: (log) => any(log, (e) => e.method === 'HEAD' && e.path.startsWith(`${B}/books`) && e.status === 200) },
      { id: '06.4', title: 'Discover allowed methods with OPTIONS /api/v1/books',
        // a browser's automatic CORS preflight does not count: the learner must send OPTIONS themselves
        check: (log) => any(log, (e) => call('OPTIONS', `${B}/books`, 204)(e) && !hdr(e, 'access-control-request-method')) },
      { id: '06.5', title: 'Send a custom User-Agent containing "trainee"',
        check: (log) => any(log, (e) => /trainee/i.test(hdr(e, 'user-agent') || '')) },
    ],
  },

  '07': {
    title: 'Querying collections: filter, sort, paginate',
    missions: [
      { id: '07.1', title: 'Filter: only sci-fi books', check: (log) => any(log, (e) => call('GET', `${B}/books`, 200)(e) && e.query.genre === 'sci-fi') },
      { id: '07.2', title: 'Sort: newest books first (sort=-year)', check: (log) => any(log, (e) => call('GET', `${B}/books`, 200)(e) && e.query.sort === '-year') },
      { id: '07.3', title: 'Paginate: page 2 with 5 per page', check: (log) => any(log, (e) => call('GET', `${B}/books`, 200)(e) && e.query.page === '2' && e.query.limit === '5') },
      { id: '07.4', title: 'Search: q=asimov (or any search term)', check: (log) => any(log, (e) => call('GET', `${B}/books`, 200)(e) && e.query.q) },
      { id: '07.5', title: 'Combine: filter + sort + limit in ONE request', check: (log) => any(log, (e) => call('GET', `${B}/books`, 200)(e) && (e.query.genre || e.query.author || e.query.available) && e.query.sort && e.query.limit) },
      { id: '07.6', title: 'Break it: get a 400 for an invalid query (e.g. limit=1000)', check: (log) => any(log, call('GET', `${B}/books`, 400)) },
    ],
  },

  '08': {
    title: 'Authentication and authorization',
    missions: [
      { id: '08.1', title: 'Fail to log in: wrong password -> 401', check: (log) => any(log, call('POST', `${B}/auth/token`, 401)) },
      { id: '08.2', title: 'Log in as reader -> 200', check: (log) => any(log, (e) => call('POST', `${B}/auth/token`, 200)(e) && e.user === 'reader') },
      { id: '08.3', title: 'Ask "who am I?": GET /api/v1/me with your token -> 200', check: (log) => any(log, call('GET', `${B}/me`, 200)) },
      { id: '08.4', title: 'Send a garbage token to /api/v1/me -> 401', check: (log) => any(log, (e) => call('GET', `${B}/me`, 401)(e) && hdr(e, 'authorization')) },
      { id: '08.5', title: 'Authenticated but not allowed: reader tries to POST a book -> 403', check: (log) => any(log, (e) => call('POST', `${B}/books`, 403)(e) && e.user === 'reader') },
    ],
  },

  '09': {
    title: 'Consuming APIs from code',
    tests: [{ id: 'client', title: 'Bookshelf client library', file: 'exercises/09-client/client.test.js' }],
  },

  '10': {
    title: 'Using endpoints in your own applications',
    tests: [{ id: 'bff', title: 'Book Finder app: backend-for-frontend integration', file: 'exercises/10-integration/bff.test.js' }],
  },

  '11': { title: 'Build your first REST API', tests: tasksLevels(1, 3) },
  '12': { title: 'Validation, querying and pagination', tests: tasksLevels(1, 4) },
  '13': { title: 'Securing your API', tests: tasksLevels(1, 5) },

  '14': {
    title: 'Testing APIs',
    mutation: {
      testFile: 'exercises/14-testing/notes-api.test.js',
      solutionFile: 'solutions/14-testing/notes-api.test.js',
      bugs: [
        ['wrong-create-status', 'POST /notes returns 200 instead of 201'],
        ['missing-location', 'POST /notes forgets the Location header'],
        ['accepts-empty-title', 'Validation accepts an empty title'],
        ['delete-does-nothing', 'DELETE returns 204 but the note still exists'],
        ['missing-returns-200', 'GET of a missing note returns 200 with null'],
        ['patch-replaces', 'PATCH wipes fields that were not sent (behaves like PUT)'],
        ['pagination-off-by-one', 'page=2 returns the same items as page=1'],
      ],
    },
  },

  '15': {
    title: 'Caching, concurrency and idempotency',
    missions: [
      { id: '15.1', title: 'Conditional GET: send If-None-Match with a book\'s ETag -> 304', check: (log) => any(log, (e) => e.method === 'GET' && isBookPath(e.path) && e.status === 304) },
      { id: '15.2', title: 'Lost-update protection: PATCH/PUT with a stale If-Match -> 412', check: (log) => any(log, (e) => ['PATCH', 'PUT'].includes(e.method) && e.status === 412) },
      { id: '15.3', title: 'Safe update: PATCH/PUT with the current If-Match -> 200', check: (log) => any(log, (e) => ['PATCH', 'PUT'].includes(e.method) && isBookPath(e.path) && hdr(e, 'if-match') && e.status === 200) },
      { id: '15.4', title: 'Idempotent create: repeat a POST with the same Idempotency-Key (replayed)', check: (log) => any(log, (e) => e.method === 'POST' && e.path === `${B}/books` && e.replayed) },
    ],
    tests: tasksLevels(1, 6),
  },

  '16': {
    title: 'API design and OpenAPI',
    tests: [{ id: 'openapi', title: 'OpenAPI description of the Tasks API', file: 'exercises/16-openapi/openapi.test.js' }],
  },

  '17': {
    title: 'Versioning and evolving APIs',
    missions: [
      { id: '17.1', title: 'Call the deprecated v0 API and read its Deprecation/Sunset headers', check: (log) => any(log, call('GET', '/api/v0/books', 200)) },
      { id: '17.2', title: 'Call the v2 API (new representation)', check: (log) => any(log, call('GET', '/api/v2/books', 200)) },
      { id: '17.3', title: 'Follow a v2 cursor to the next page', check: (log) => any(log, (e) => call('GET', '/api/v2/books', 200)(e) && e.query.cursor) },
    ],
    tests: tasksLevels(1, 7),
  },

  '18': {
    title: 'Async operations and webhooks',
    missions: [
      { id: '18.1', title: 'Start an export job: POST /api/v1/exports -> 202 Accepted', check: (log) => any(log, call('POST', `${B}/exports`, 202)) },
      { id: '18.2', title: 'Poll the job status: GET /api/v1/jobs/{id}', check: (log) => any(log, call('GET', /^\/api\/v1\/jobs\/[^/]+$/, 200)) },
      { id: '18.3', title: 'Download the finished export: GET /api/v1/exports/{id} -> 200', check: (log) => any(log, call('GET', /^\/api\/v1\/exports\/[^/]+$/, 200)) },
      { id: '18.4', title: 'Register a webhook: POST /api/v1/webhooks -> 201', check: (log) => any(log, call('POST', `${B}/webhooks`, 201)) },
      { id: '18.5', title: 'Your receiver accepted a signed delivery (2xx)', hint: 'Run your receiver (npm run receiver), register it, then POST /api/v1/webhooks/{id}/test',
        check: (log, extra) => (extra.deliveries || []).some((d) => d.status >= 200 && d.status < 300) },
    ],
    tests: [{ id: 'receiver', title: 'Webhook receiver', file: 'exercises/18-webhooks/receiver.test.js' }],
  },

  '19': {
    title: 'Production readiness',
    missions: [
      { id: '19.1', title: 'Hit the rate limit on /api/v1/limited -> 429', check: (log) => any(log, call('GET', `${B}/limited`, 429)) },
      { id: '19.2', title: 'Survive a flaky endpoint: 503 then 200 on /api/v1/flaky', check: (log) => any(log, call('GET', `${B}/flaky`, 503)) && any(log, call('GET', `${B}/flaky`, 200)) },
    ],
    tests: [{ id: 'middleware', title: 'Production middleware', file: 'exercises/19-production/middleware.test.js' }],
  },

  '20': {
    title: 'Capstone: Library Lending API',
    tests: [{ id: 'capstone', title: 'Capstone acceptance tests', file: 'exercises/20-capstone/acceptance.test.js' }],
  },
};
