# Endpoints: what they are and how they are used

"Which endpoint do I call?" is probably the most common question in API work. This module explains exactly what an endpoint is, how to read one, how to call one, how to find them, and how they are implemented on the server.

## What is an endpoint?

An **endpoint** is one specific operation an API exposes. It is identified by:

- an **HTTP method**, such as `GET`, and
- a **path template**, such as `/books/{id}/reviews`,

and it comes with a **contract**: which parameters it takes, what body it expects, what authentication it needs, and which responses it can return.

![Anatomy of an endpoint](../course/public/diagrams/03-endpoint-anatomy.svg)

> **Key idea** The method is **part of the endpoint**. `GET /books/{id}` and `DELETE /books/{id}` are two different endpoints that happen to share a path.

### Endpoint vs resource vs URL vs route

These words get mixed up all the time. Here is how they differ:

| Term | Meaning | Example |
|---|---|---|
| **Resource** | The *thing* | "book number 3" |
| **URI / URL** | The *address* of one resource | `http://localhost:4000/api/v1/books/3` |
| **Path template** | A URL pattern with placeholders | `/api/v1/books/{id}` |
| **Endpoint** | Method + path template (+ contract) | `GET /api/v1/books/{id}` |
| **Route** | The server-side code that handles an endpoint | `route('GET', '/books/:id', getBook)` |

![One resource, many endpoints](../course/public/diagrams/03-one-resource-many-endpoints.svg)

## The parts of an endpoint call

### Base URL

Every endpoint lives under the API's **base URL**: the scheme, host, port and usually a version prefix.

| API | Base URL |
|---|---|
| Bookshelf (this course) | `http://localhost:4000/api/v1` |
| GitHub | `https://api.github.com` |
| Stripe | `https://api.stripe.com/v1` |

Documentation usually lists endpoints **relative to the base URL**: "`GET /books/{id}`" means `GET http://localhost:4000/api/v1/books/3`.

### Path parameters vs query parameters

![Path vs query parameters](../course/public/diagrams/03-path-vs-query.svg)

| | Path parameter | Query parameter |
|---|---|---|
| Looks like | `/books/{id}` → `/books/3` | `/books?genre=sci-fi` |
| Purpose | **Identifies** which resource | **Refines** the result (filter, sort, page, search) |
| Required? | Yes; without it the URL means something else | Usually optional, with defaults |
| Example | `GET /users/42/orders/7` | `GET /orders?status=shipped&sort=-date` |

> **Tip** A handy test: if removing the value would point at a **different resource**, it belongs in the path. If it only changes **which items or how they are shown**, it is a query parameter.

### Headers and body

Some endpoints also need:
- **headers**, e.g. `Authorization` for protected endpoints, `Content-Type` when sending a body
- a **request body**, for `POST`, `PUT` and `PATCH`, in the format the docs specify

### Responses

The contract lists the possible **status codes** and the **shape of each response body**. A good client handles the error responses too, not just the happy path.

## Reading endpoint documentation

Every API's reference docs follow roughly this layout. Learn to scan it quickly:

![How to read endpoint documentation](../course/public/diagrams/03-reading-docs.svg)

When you read a new endpoint, ask these questions in order:

1. **Method and path?** Which path parameters do I need to fill in?
2. **Auth?** Do I need a token or key? Which permission or role?
3. **Input?** Query parameters, headers, and the body schema: which fields are required?
4. **Output?** The success status and body shape.
5. **Errors?** Which 4xx codes can happen, and what do they mean here?
6. **Example?** Copy it, run it, then modify it.

> **Real world** Open the GitHub REST API docs for "Get a repository" and find each of the six answers. It is exactly this structure: `GET /repos/{owner}/{repo}`, two path parameters, optional auth, `200`, `301`, `403` and `404` responses, and a curl example.

## Discovering the endpoints of an API

How do you find out which endpoints exist?

1. **Reference documentation** is the primary source.
2. **An OpenAPI specification**: a machine-readable list of every endpoint (module 16). Tools turn it into interactive docs.
3. **An index or root endpoint**: `GET /api/v1` on the Bookshelf API lists its links.
4. **Hypermedia links in responses**, such as `links.next`, `_links.self` and `Location` headers. They tell you where to go next.
5. **`OPTIONS`** on a path returns an `Allow` header listing its methods (module 6).

The course app's **📚 Endpoint Explorer** is the documentation for the Bookshelf API. Open it now and browse the groups. Click a row to expand its parameters, example body and responses.

## How endpoints are implemented on the server

On the server, each endpoint is a **route**: a method and a path pattern mapped to a **handler function**. When a request arrives, a **router** finds the matching route and runs its handler.

![Server side: routes and handlers](../course/public/diagrams/03-routing.svg)

```js
// The heart of every API server (you will build one in module 11):
route('GET',    '/books',             listBooks);
route('POST',   '/books',             createBook);
route('GET',    '/books/:id',         getBook);      // ':id' captures "3" from /books/3
route('GET',    '/books/:id/reviews', listReviews);
```

This also explains two status codes you will meet constantly:

| Situation | Status |
|---|---|
| No route matches the **path** at all | **404 Not Found** |
| The path matches, but no route for this **method** | **405 Method Not Allowed**, with an `Allow` header |

## Designing endpoints for a feature

Endpoints are designed, not invented on the fly. Given a feature such as *"readers can review books, and see all reviews of a book"*, a REST designer thinks:

1. **What are the resources?** Books and reviews. A review belongs to a book.
2. **What are the addresses?** `/books/{id}/reviews` for the collection and `/books/{id}/reviews/{reviewId}` for one review.
3. **Which operations?** List (`GET` on the collection), create (`POST` on the collection), read one (`GET` on the item).
4. **Contracts?** The body `{rating, comment}`, `201` plus `Location` on create, `404` if the book does not exist, and `422` for a bad rating.

That gives three endpoints, and it is exactly what the Bookshelf API offers.

## Hands-on missions

### Mission 03.1: call five different endpoints

Use the **Endpoint Explorer** ("Try it ➤") or curl to successfully call **five different endpoints**. Remember that method plus path template is what counts, not the exact URL. For example:

```bash
curl http://localhost:4000/api/v1
curl http://localhost:4000/api/v1/books
curl http://localhost:4000/api/v1/books/7
curl http://localhost:4000/api/v2/books
curl http://localhost:4000/api/v1/books/3/reviews
```

(`/books/1` and `/books/2` are the **same** endpoint.)

### Mission 03.2: a nested collection

List the reviews of a book. Here `{id}` is a path parameter:

```bash
curl http://localhost:4000/api/v1/books/3/reviews
```

### Mission 03.3: two path parameters

Book 3 has reviews with ids 1 and 2. Fetch one review:

```bash
curl http://localhost:4000/api/v1/books/3/reviews/1
```

Now try `/books/9/reviews/1`. Why is that a 404, even though review 1 exists? (The review exists, but it does not belong to book 9. The **whole path** identifies the resource.)

### Mission 03.4: one endpoint, different query parameters

Call `GET /api/v1/books` with two different query strings:

```bash
curl "http://localhost:4000/api/v1/books?genre=horror"
curl "http://localhost:4000/api/v1/books?author=tolkien"
```

Same endpoint, different results. Query parameters refine; they do not create new endpoints.

### Mission 03.5: 404 vs 405

```bash
curl -i http://localhost:4000/api/v1/unicorns
curl -i -X DELETE http://localhost:4000/api/v1/books
```

The first path does not exist (**404**). The second path exists, but has no `DELETE` endpoint (**405**). Find the `Allow` header in the 405 response.

## Common mistakes

| Mistake | Symptom | Fix |
|---|---|---|
| Forgetting the version prefix | 404 on `/books` | Use the full base URL: `/api/v1/books` |
| Literal braces: `/books/{3}` | 404 | Replace the placeholder entirely: `/books/3` |
| Wrong method | 405 | Check the docs; read the `Allow` header |
| Query string not quoted in bash | Only the first parameter arrives | Wrap the URL in quotes |
| Trailing slash differences | 404 on some APIs | Follow the docs exactly |

## Key takeaways

- An **endpoint** = **method + path template + contract**.
- **Path parameters identify**, **query parameters refine**.
- Read docs in order: method/path → auth → input → output → errors → example.
- On the server, an endpoint is a **route** that maps to a **handler**. No path means 404; wrong method means 405.

Next: [Module 4: Resources, URIs and methods](04-resources-and-methods.md), where you start changing data.
