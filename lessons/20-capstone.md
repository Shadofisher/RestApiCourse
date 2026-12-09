# Capstone: Library Lending API

This is where everything comes together. You design and build a complete, production-style REST API for a library: books, members and loans, with real business rules. An automated **acceptance test suite** decides when you are done. Passing it unlocks your certificate.

Plan **4–8 hours**. Work in small steps, run the tests often, and reuse anything from your Tasks API.

## The domain

![Capstone domain](../course/public/diagrams/20-domain.svg)

![A loan's lifecycle](../course/public/diagrams/20-loan-states.svg)

## Specification

### General

- Base URL: `http://localhost:5300`. Start it with `npm run capstone`.
- Write your code in `exercises/20-capstone/server.js`. Export `createApp({ apiKey, now })`.
- **Always** use `options.now()` for the current time (milliseconds). The tests move the clock forward to make loans overdue.
- JSON in, JSON out. Errors are `application/problem+json` with `type, title, status, detail, instance`, plus `errors: [{ field, message }]` for 422.
- Unknown path → 404. Known path but wrong method → 405 + `Allow`.
- Malformed JSON or a non-object body → 400. A body that is not `application/json` → 415.

### Security

- Librarian API key: `X-API-Key: librarian-key` (from `options.apiKey`). Compare it in **constant time**.
- **Public:** `GET /health`, `GET /books`, `GET /books/{id}`.
- **Everything else needs the key**, including reading members and loans (personal data!). Missing or wrong key → **401** with a `WWW-Authenticate` header.

### Books

| Endpoint | Behaviour |
|---|---|
| `GET /books?available=&page=&limit=` | `{ data, meta: { page, limit, total, totalPages } }`; `limit` 1–100 (default 20), else 400; `available=true` means at least one free copy |
| `POST /books` | Body `{ title, author, copies? }`. Title and author are required non-empty strings; `copies` is an integer 1–1000 (default 1); unknown fields → 422. **201** + `Location: /books/{id}` |
| `GET /books/{id}` | The book **plus `availableCopies`** (= copies minus active loans). Sends an `ETag`; `If-None-Match` → 304 |
| `PATCH /books/{id}` | Partial update; honours `If-Match` (412); `copies` cannot drop below the number on loan (409) |
| `DELETE /books/{id}` | 204; **409** if the book has active loans |

### Members

| Endpoint | Behaviour |
|---|---|
| `POST /members` | `{ name, email }`; a valid email, **unique case-insensitively** (409 when duplicated); 201 + Location |
| `GET /members` | Paginated list |
| `GET /members/{id}` | The member **plus `activeLoans`** (a count) |
| `GET /members/{id}/loans?status=` | That member's loans, optionally filtered by `active`, `overdue` or `returned` (anything else → 400) |

### Loans

A loan: `{ id, memberId, bookId, loanedAt, dueAt, returnedAt, status }`.
`status` is **derived**: `returned` if `returnedAt` is set; otherwise `overdue` if `dueAt` is before now; otherwise `active`.

| Endpoint | Behaviour |
|---|---|
| `POST /loans` | `{ memberId, bookId, days? }`; `days` 1–30 (default 14); `dueAt = loanedAt + days`. **201** + Location |
| `GET /loans?status=` | All loans, optionally filtered |
| `GET /loans/{id}` | One loan |
| `POST /loans/{id}/return` | Sets `returnedAt`; 200 with the loan. Returning again → **409** |

### Business rules for `POST /loans`

| Rule | Response |
|---|---|
| `memberId` or `bookId` missing, not an integer, or **not existing** | **422**, naming the field (it is a reference in the *body*, so not a 404) |
| The member already has **3** active (including overdue) loans | **409** |
| The member has an **overdue** loan | **409**: return overdue books first |
| No copies of the book are available | **409** |

## How to approach it

1. **Read the acceptance tests**: `exercises/20-capstone/acceptance.test.js`. In real projects acceptance criteria are written first; read them like a spec.
2. **Model the data** (three Maps) and write small helpers: `bookView(b)` (adds `availableCopies`), `loanStatus(l)`, `activeLoans()`.
3. **Build vertically**, one feature at a time, running the tests after each one:
   - health, 404/405 → auth → books CRUD → members → loans → rules → return → overdue → ETags
4. **Refactor** once it is green: remove duplication and name things well.

```bash
npm run check -- 20
# or, for faster feedback while you work:
node --test exercises/20-capstone/acceptance.test.js
```

Try it by hand too:

```bash
npm run capstone
curl -i -X POST http://localhost:5300/books -H "X-API-Key: librarian-key" -H "Content-Type: application/json" -d '{"title":"Dune","author":"Frank Herbert","copies":2}'
```

## Stretch goals (optional, ungraded)

Make it a portfolio piece:

- Write an **OpenAPI** description of it (module 16), and validate it with the module 16 test as a template.
- Add **webhooks** for `loan.overdue` (module 18).
- Add **rate limiting**, structured logging and request IDs, reusing your module 19 middleware.
- Add **cursor pagination** for loans (module 17).
- Persist data to a JSON file, or to SQLite (`node:sqlite` in Node 22+), so it survives restarts.
- Put it on GitHub with a README that explains your design decisions.

## Certificate

When every module is complete, open **🏆 Certificate** in the course app, add your name on the dashboard, and print or save it as a PDF.

## What you have learned

Look back at module 1. You can now:

- read and write raw HTTP, and explain every part of a request and response
- design endpoints and resources, and choose the right methods and status codes
- query, authenticate against and integrate real APIs, from code and in real applications
- build APIs from scratch with validation, security, tests, caching, concurrency control and idempotency
- document APIs with OpenAPI, version and evolve them safely
- handle async work and webhooks securely, and make an API production-ready

**Congratulations: you are a REST API developer.** 🚀
