'use strict';
// Endpoint catalogue of the Bookshelf Practice API, shown in the app's Endpoint Explorer.

const auth = { none: 'None', any: 'Bearer token (any role)', editor: 'Bearer token (editor or admin)', admin: 'Bearer token (admin)' };

module.exports = [
  { group: 'Discovery', method: 'GET', path: '/api/v1', summary: 'API index - lists the endpoints and training accounts', auth: auth.none, example: '/api/v1' },
  { group: 'Discovery', method: 'ANY', path: '/api/v1/echo', summary: 'Echoes back exactly what you sent: method, query, headers, body', auth: auth.none, example: '/api/v1/echo?name=Ada',
    params: [{ in: 'query', name: '(any)', desc: 'Anything you like - it is echoed back' }] },

  { group: 'Auth', method: 'POST', path: '/api/v1/auth/token', summary: 'Exchange username + password for a bearer token (valid 1 hour)', auth: auth.none,
    body: '{\n  "username": "editor",\n  "password": "editor123"\n}', responses: '200 token · 401 bad credentials · 422 missing fields' },
  { group: 'Auth', method: 'GET', path: '/api/v1/me', summary: 'Who am I? Returns the user and permissions behind your token', auth: auth.any, responses: '200 · 401' },

  { group: 'Books', method: 'GET', path: '/api/v1/books', summary: 'List books (filter, search, sort, paginate). Also available as CSV.', auth: auth.none, example: '/api/v1/books?genre=sci-fi&sort=-year&limit=5',
    params: [
      { in: 'query', name: 'genre', desc: 'classic | sci-fi | fantasy | mystery | horror | non-fiction' },
      { in: 'query', name: 'author', desc: 'Case-insensitive substring' },
      { in: 'query', name: 'available', desc: 'true | false' },
      { in: 'query', name: 'q', desc: 'Search title and author' },
      { in: 'query', name: 'year_from / year_to', desc: 'Publication year range' },
      { in: 'query', name: 'sort', desc: 'id | title | author | year, prefix "-" for descending' },
      { in: 'query', name: 'page / limit', desc: 'Page number (1+) and page size (1-50, default 10)' },
    ], responses: '200 · 400 bad query · 406 unsupported Accept' },
  { group: 'Books', method: 'POST', path: '/api/v1/books', summary: 'Create a book. Supports Idempotency-Key.', auth: auth.editor,
    body: '{\n  "title": "Kindred",\n  "author": "Octavia E. Butler",\n  "year": 1979,\n  "genre": "sci-fi"\n}', responses: '201 + Location · 400 · 401 · 403 · 409 duplicate ISBN · 415 · 422' },
  { group: 'Books', method: 'GET', path: '/api/v1/books/{id}', summary: 'Get one book. Returns an ETag; supports If-None-Match (304).', auth: auth.none, example: '/api/v1/books/3',
    params: [{ in: 'path', name: 'id', desc: 'Book id (integer)' }], responses: '200 · 304 · 404' },
  { group: 'Books', method: 'PUT', path: '/api/v1/books/{id}', summary: 'Replace a book entirely. Supports If-Match (412).', auth: auth.editor, example: '/api/v1/books/3',
    body: '{\n  "title": "Dune",\n  "author": "Frank Herbert",\n  "year": 1965,\n  "genre": "sci-fi",\n  "available": false\n}', responses: '200 · 401 · 403 · 404 · 412 · 422' },
  { group: 'Books', method: 'PATCH', path: '/api/v1/books/{id}', summary: 'Change some fields of a book. Supports If-Match (412).', auth: auth.editor, example: '/api/v1/books/3',
    body: '{\n  "available": false\n}', responses: '200 · 401 · 403 · 404 · 412 · 422' },
  { group: 'Books', method: 'DELETE', path: '/api/v1/books/{id}', summary: 'Delete a book (and its reviews).', auth: auth.admin, example: '/api/v1/books/24', responses: '204 · 401 · 403 · 404' },

  { group: 'Reviews', method: 'GET', path: '/api/v1/books/{id}/reviews', summary: 'List the reviews of a book (nested collection)', auth: auth.none, example: '/api/v1/books/3/reviews' },
  { group: 'Reviews', method: 'POST', path: '/api/v1/books/{id}/reviews', summary: 'Review a book', auth: auth.any, example: '/api/v1/books/3/reviews',
    body: '{\n  "rating": 5,\n  "comment": "Loved it"\n}', responses: '201 + Location · 401 · 404 · 422' },
  { group: 'Reviews', method: 'GET', path: '/api/v1/books/{id}/reviews/{reviewId}', summary: 'Get one review (two path parameters)', auth: auth.none, example: '/api/v1/books/3/reviews/1' },

  { group: 'Async & webhooks', method: 'POST', path: '/api/v1/exports', summary: 'Start an export job - returns 202 Accepted + Location of the job', auth: auth.any,
    body: '{\n  "format": "csv",\n  "genre": "sci-fi"\n}', responses: '202 + Location · 401 · 422' },
  { group: 'Async & webhooks', method: 'GET', path: '/api/v1/jobs/{jobId}', summary: 'Poll a job: pending -> running -> completed', auth: auth.none, example: '/api/v1/jobs/job_1' },
  { group: 'Async & webhooks', method: 'GET', path: '/api/v1/exports/{jobId}', summary: 'Download the result of a completed export', auth: auth.none, example: '/api/v1/exports/job_1', responses: '200 · 404 · 409 not ready' },
  { group: 'Async & webhooks', method: 'POST', path: '/api/v1/webhooks', summary: 'Subscribe a URL to events (book.created, book.updated, book.deleted)', auth: auth.editor,
    body: '{\n  "url": "http://localhost:5050/webhooks",\n  "events": ["book.created"],\n  "secret": "my-very-secret-key-123"\n}', responses: '201 · 401 · 403 · 422' },
  { group: 'Async & webhooks', method: 'GET', path: '/api/v1/webhooks', summary: 'List webhook subscriptions', auth: auth.editor },
  { group: 'Async & webhooks', method: 'POST', path: '/api/v1/webhooks/{id}/test', summary: 'Send a signed "ping" event to the subscription', auth: auth.editor, example: '/api/v1/webhooks/wh_1/test' },
  { group: 'Async & webhooks', method: 'GET', path: '/api/v1/webhooks/{id}/deliveries', summary: 'Delivery attempts and the status your receiver returned', auth: auth.editor, example: '/api/v1/webhooks/wh_1/deliveries' },
  { group: 'Async & webhooks', method: 'DELETE', path: '/api/v1/webhooks/{id}', summary: 'Unsubscribe', auth: auth.editor, example: '/api/v1/webhooks/wh_1' },

  { group: 'Resilience', method: 'GET', path: '/api/v1/limited', summary: 'Rate limited: 5 requests per 10 seconds, then 429 + Retry-After', auth: auth.none },
  { group: 'Resilience', method: 'GET', path: '/api/v1/flaky', summary: 'Fails twice with 503 + Retry-After, then succeeds', auth: auth.none },

  { group: 'Versions', method: 'GET', path: '/api/v0/books', summary: 'DEPRECATED legacy version - watch the Deprecation, Sunset and Link headers', auth: auth.none },
  { group: 'Versions', method: 'GET', path: '/api/v2/books', summary: 'v2: new representation, hypermedia links, cursor pagination', auth: auth.none, example: '/api/v2/books?limit=5',
    params: [{ in: 'query', name: 'limit', desc: '1-50' }, { in: 'query', name: 'cursor', desc: 'Opaque value from page.nextCursor' }, { in: 'query', name: 'genre', desc: 'Filter by genre' }] },
  { group: 'Versions', method: 'GET', path: '/api/v2/books/{id}', summary: 'v2 representation of one book', auth: auth.none, example: '/api/v2/books/3' },
];
