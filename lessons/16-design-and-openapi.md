# API design and OpenAPI

Up to now you have implemented APIs someone else designed. Experts design APIs **before** writing code: they agree the contract with the people who will use it, and describe it in a machine-readable format, **OpenAPI**.

## Principles of good API design

1. **Design for the consumer.** Start from the use cases ("a reader wants to see a book's reviews"), not from your database tables.
2. **Be consistent.** The same casing, pagination, error format and date format everywhere. Consistency beats cleverness.
3. **Use HTTP properly.** Nouns in paths, verbs as methods, meaningful status codes, standard headers.
4. **Make the common case easy** and the rare case possible: sensible defaults, optional parameters.
5. **Be strict in what you accept, and helpful in your errors.**
6. **Plan for change**: versioning and additive evolution (module 17).
7. **Secure by default**: authentication on every endpoint unless it is deliberately public.

### Naming

![Verbs belong in methods, not paths](../course/public/diagrams/16-naming.svg)

| Concern | Recommended convention |
|---|---|
| Paths | Plural nouns, lowercase, hyphens: `/order-items/{id}` |
| JSON fields | `camelCase` (JavaScript ecosystem) or `snake_case` (Stripe, GitHub). Pick one. |
| Dates | ISO 8601 in UTC: `2026-05-02T10:14:07Z` |
| Money | Integers in minor units plus a currency: `{"amount": 1999, "currency": "EUR"}`. Never floats! |
| IDs | Strings are more future-proof than integers (`"ord_8f3a"`) |
| Booleans | `isActive` / `active`, never `"Y"`/`"N"` |
| Enums | Lowercase strings: `"pending"`, `"shipped"` |

### Actions that don't fit CRUD

Sometimes an operation is genuinely a verb: *cancel an order*, *return a loan*, *resend an email*. The usual options:

| Approach | Example |
|---|---|
| Model it as a **state change** | `PATCH /orders/7 {"status": "cancelled"}` |
| An **action sub-resource** (pragmatic, very common) | `POST /orders/7/cancel` |
| Create a **new resource** that represents the action | `POST /refunds {"orderId": 7}` |

> **Real world** Stripe uses `POST /v1/payment_intents/{id}/cancel`. GitHub uses `PUT /repos/{owner}/{repo}/pulls/{n}/merge`. Your capstone uses `POST /loans/{id}/return`.

### Style guides

Large organisations publish API style guides so that hundreds of teams build APIs that feel like one product. Read one, such as the **Google API Design Guide**, the **Zalando RESTful API Guidelines** or the **Microsoft REST API Guidelines**. You will recognise everything from this course.

## OpenAPI: the contract as a file

**OpenAPI** (formerly Swagger) is the industry-standard format for describing HTTP APIs, in YAML or JSON.

![Design-first with OpenAPI](../course/public/diagrams/16-design-first.svg)

From one OpenAPI document you can generate interactive documentation (Swagger UI, Redoc), client SDKs in dozens of languages, mock servers, request validators, contract tests and fuzzers.

### The structure

```json
{
  "openapi": "3.1.0",
  "info": { "title": "Tasks API", "version": "1.0.0", "description": "…" },
  "servers": [{ "url": "http://localhost:5000" }],
  "paths": {
    "/tasks/{id}": {
      "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "integer" } }],
      "get": {
        "operationId": "getTask",
        "summary": "Get one task",
        "responses": {
          "200": { "description": "The task",
                   "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Task" } } } },
          "404": { "$ref": "#/components/responses/NotFound" }
        }
      }
    }
  },
  "components": {
    "schemas": { "Task": { "type": "object", "properties": { "id": { "type": "integer" } } } },
    "responses": { "NotFound": { "description": "No such task" } },
    "securitySchemes": { "bearerAuth": { "type": "http", "scheme": "bearer" } }
  }
}
```

| Section | Holds |
|---|---|
| `info`, `servers` | Metadata and base URLs |
| `paths` | Every endpoint: path → method → operation |
| operation | `operationId`, `summary`, `parameters`, `requestBody`, `responses`, `security` |
| `components` | Reusable `schemas`, `responses`, `parameters` and `securitySchemes`, referenced with `$ref` |

Schemas use **JSON Schema** (`type`, `properties`, `required`, `enum`, `minLength`, `format: date-time`…).

### Design-first vs code-first

| | Design-first | Code-first |
|---|---|---|
| Flow | Write the OpenAPI → review → implement | Implement → generate OpenAPI from annotations |
| Strength | Consumers review **before** you build; parallel work with mocks | Spec never drifts from the code |
| Risk | Spec and code drift apart without contract tests | The design becomes an afterthought |

Mature teams combine them: design-first, plus contract tests in CI that fail when the code and the spec disagree.

## Exercise 1: design review (self-assessed)

Open `exercises/16-openapi/design-review.md`. It describes a badly designed "LibraryHub" API with more than a dozen problems. Write down every issue you can find and propose a better design, then compare notes with a colleague or your instructor. This exercise is not graded automatically. Design review is a conversation, not a test.

## Exercise 2: describe the Tasks API in OpenAPI (graded)

Complete `exercises/16-openapi/openapi.json` so that it fully describes your Tasks API (levels 1–6):

- every endpoint: `GET`/`POST /tasks`, `GET`/`PUT`/`PATCH`/`DELETE /tasks/{id}`
- a unique `operationId` and a `summary` for each operation
- the path parameter `id` (integer, required)
- the query parameters of `GET /tasks`
- `components.schemas.Task` (with `priority` as an enum) and a `Problem` schema
- request bodies (required, with `title` required for create)
- the important responses: 201 with a `Location` header, 200, 204, 404 and 422, with errors as `application/problem+json`
- a bearer `securityScheme`, required on write operations
- every `$ref` must resolve

```bash
npm run check -- 16
```

> **Tip** Want to see it rendered? Paste your JSON into the online **Swagger Editor** (editor.swagger.io): it renders interactive documentation and points out errors. This optional step uses the internet; the course itself does not need it.

## Key takeaways

- Design for consumers; be consistent; use HTTP semantics; plan for change.
- Non-CRUD actions: a state change, an action sub-resource, or a new resource.
- **OpenAPI** is the contract: docs, SDKs, mocks and tests come from one file.
- Design-first plus contract tests gives the best of both approaches.

Next: [Module 17: Versioning and evolving APIs](17-versioning.md).
