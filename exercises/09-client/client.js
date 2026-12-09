'use strict';
/**
 * ============================================================================
 *  MODULE 9 PROJECT: a client library for the Bookshelf API
 * ============================================================================
 *  Real teams do not sprinkle fetch() calls all over an application. They wrap an
 *  API in a small client library (an "SDK") so the rest of the code can say
 *  `await getBook(3)` and never think about URLs, headers or error formats.
 *
 *  Implement every function below. Grade it with:   npm run check -- 09
 *  (the tests start their own copy of the practice API, so it need not be running)
 *
 *  Rules of the game:
 *   - Use the global fetch() (built into Node 18+). No libraries.
 *   - Always build URLs from base(), so the tests can point you at their server.
 *   - fetch() does NOT throw on 404 or 500! Check res.ok / res.status yourself.
 *   - On an error response, throw new ApiError(status, parsedProblemBody).
 * ============================================================================
 */

const base = () => `${process.env.BOOKSHELF_URL || 'http://localhost:4000'}/api/v1`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Thrown for any non-2xx response. `problem` is the parsed problem+json body. */
class ApiError extends Error {
  constructor(status, problem) {
    super(`${status} ${problem?.title || 'Error'}: ${problem?.detail || ''}`.trim());
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

/**
 * Exchange a username + password for a bearer token.
 *   POST {base}/auth/token  body {"username","password"}  ->  {"access_token": "tok_..."}
 * @returns {Promise<string>} the access token
 * @throws {ApiError} e.g. status 401 for a wrong password
 */
async function getToken(username, password) {
  // TODO
  throw new Error('getToken: not implemented yet');
}

/**
 * Fetch one book.
 * @returns {Promise<object|null>} the book, or null if the API answers 404
 */
async function getBook(id) {
  // TODO: GET {base}/books/{id}. 404 -> return null. Other errors -> throw ApiError.
  throw new Error('getBook: not implemented yet');
}

/**
 * Fetch EVERY book matching the filters, across all pages.
 *   listAllBooks()                     -> all 24 books
 *   listAllBooks({ genre: 'sci-fi' })  -> every sci-fi book
 * Follow the "links.next" value in each response until it is null.
 * (links are paths like /api/v1/books?page=2..., so prefix them with the server origin)
 * @returns {Promise<object[]>}
 */
async function listAllBooks(filters = {}) {
  // TODO
  throw new Error('listAllBooks: not implemented yet');
}

/**
 * Create a book (needs an editor/admin token).
 * @returns {Promise<{book: object, location: string}>} the created book and the Location header
 * @throws {ApiError} e.g. 422 with problem.errors when validation fails
 */
async function createBook(token, book) {
  // TODO: POST {base}/books with Authorization: Bearer <token> and Content-Type: application/json
  throw new Error('createBook: not implemented yet');
}

/**
 * Safely update a book without overwriting someone else's change:
 *   1. GET the book and read its ETag header
 *   2. PATCH it with the changes and the header If-Match: <etag>
 *   3. If the PATCH answers 412 (someone changed it meanwhile), repeat once from step 1.
 * @returns {Promise<object>} the updated book
 */
async function updateBookSafely(token, id, changes) {
  // TODO
  throw new Error('updateBookSafely: not implemented yet');
}

/**
 * fetch() with retries for TRANSIENT failures: status 429 or 503, or a network error.
 *  - If the response has a Retry-After header (seconds), wait that long.
 *  - Otherwise wait baseDelayMs * 2^attempt (exponential backoff), plus a little random jitter.
 *  - Never retry other statuses (a 404 will not fix itself!): return the response immediately.
 *  - After `retries` retries, return the last response (or rethrow the last network error).
 * Try it against {base}/flaky, which fails twice before succeeding.
 * @returns {Promise<Response>}
 */
async function fetchWithRetry(url, options = {}, { retries = 3, baseDelayMs = 300 } = {}) {
  // TODO
  throw new Error('fetchWithRetry: not implemented yet');
}

module.exports = { ApiError, getToken, getBook, listAllBooks, createBook, updateBookSafely, fetchWithRetry };

// Playground: run `node exercises/09-client/client.js` with the practice API running.
if (require.main === module) {
  (async () => {
    const book = await getBook(3);
    console.log('Book 3 is:', book && book.title);
    const all = await listAllBooks();
    console.log(`There are ${all.length} books.`);
  })().catch((e) => console.error('Error:', e.message));
}
