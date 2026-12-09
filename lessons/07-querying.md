# Querying collections: filter, sort, paginate

Real collections hold thousands or millions of items. Clients need to ask for **just the right slice**: only the sci-fi books, newest first, twenty at a time. Query parameters are how REST APIs offer that.

## The query pipeline

A server answers a collection query in a fixed order:

![The query pipeline](../course/public/diagrams/07-query-pipeline.svg)

1. **Filter**: keep only the matching items.
2. **Sort**: put them in order.
3. **Paginate**: cut out one page.
4. **Describe**: return the page plus **metadata** (total, pages) and **links** (next, previous).

> **Key idea** `total` is counted **after filtering** and **before paginating**. It answers "how many sci-fi books are there?", not "how many are on this page?".

## Filtering

Filters are query parameters named after fields:

```bash
curl "http://localhost:4000/api/v1/books?genre=sci-fi"
curl "http://localhost:4000/api/v1/books?available=false"
curl "http://localhost:4000/api/v1/books?author=le%20guin"     # case-insensitive substring
curl "http://localhost:4000/api/v1/books?year_from=1900&year_to=1950"
```

Combining filters means **AND**: `?genre=sci-fi&available=true` returns sci-fi books that are available.

### Search

Free-text search usually gets its own parameter, `q` by convention:

```bash
curl "http://localhost:4000/api/v1/books?q=the"
```

### Filtering conventions in the wild

| Style | Example | Used by |
|---|---|---|
| Plain field names | `?status=open&label=bug` | GitHub, most APIs |
| Operators in the name | `?year_from=1900`, `?created[gte]=…` | Stripe (`created[gte]`) |
| Bracket syntax | `?filter[genre]=sci-fi` | JSON:API |
| A query language | `?$filter=year gt 1950` | OData (Microsoft) |

## Sorting

```bash
curl "http://localhost:4000/api/v1/books?sort=year"     # oldest first
curl "http://localhost:4000/api/v1/books?sort=-year"    # "-" means descending
curl "http://localhost:4000/api/v1/books?sort=title"
```

A good API always applies a **deterministic tie-breaker**, such as the id. Without one, two items with the same year could swap places between page 1 and page 2.

## Pagination

![Offset pagination](../course/public/diagrams/07-pagination.svg)

The Bookshelf API uses **page-based** (offset) pagination:

```bash
curl "http://localhost:4000/api/v1/books?page=2&limit=5"
```

```json
{
  "data": [ …5 books… ],
  "meta": { "page": 2, "limit": 5, "total": 24, "totalPages": 5 },
  "links": {
    "self":  "/api/v1/books?page=2&limit=5",
    "first": "/api/v1/books?page=1&limit=5",
    "last":  "/api/v1/books?page=5&limit=5",
    "prev":  "/api/v1/books?page=1&limit=5",
    "next":  "/api/v1/books?page=3&limit=5"
  }
}
```

The same links also arrive in the standard **`Link` header**, which is how GitHub paginates:

```http
Link: </api/v1/books?page=3&limit=5>; rel="next", </api/v1/books?page=1&limit=5>; rel="prev", ...
X-Total-Count: 24
```

> **Tip** Clients should **follow `next`** rather than build page URLs themselves. Then the server can change its pagination scheme without breaking anyone. You will write exactly that loop in module 9.

### Pagination styles compared

| Style | Request | Pros | Cons |
|---|---|---|---|
| **Page / offset** | `?page=3&limit=20` or `?offset=40&limit=20` | Simple; jump to any page; show "page 3 of 9" | Slow on deep pages; items shift when data changes |
| **Cursor** | `?cursor=eyJhZnRlciI6NDB9&limit=20` | Stable and fast at any depth | No "jump to page 9"; the cursor is opaque |
| **Keyset** | `?after_id=40&limit=20` | Like cursor, but transparent | Tied to one sort order |

You will implement cursor pagination in module 17.

## Strict vs lenient query handling

What should happen with `?gnere=fantasy` (a typo)?

- A **lenient** API ignores unknown parameters and returns **all** books. The bug goes unnoticed.
- A **strict** API returns **400**: "Unknown query parameter: gnere". The bug is caught immediately.

The Bookshelf API is strict. Invalid **values** (`?limit=1000`, `?sort=colour`, `?available=yes`) are also rejected with 400 and a helpful message.

> **Expert** Strictness has a cost: adding a new optional parameter later is safe, but old clients that send unknown parameters to a strict server break. Many public APIs are strict about **values** but lenient about **unknown names**. Whichever you choose, document it.

## Hands-on missions

### Mission 07.1: filter

Get only the sci-fi books. How many are there? Check `meta.total`.

### Mission 07.2: sort

Get the books **newest first** with `sort=-year`. Which book is first?

### Mission 07.3: paginate

Get **page 2** with **5 books per page**. Follow `links.next` by hand to page 3.

### Mission 07.4: search

Search for a word with `q`, for example `q=asimov` or `q=the`.

### Mission 07.5: combine

In **one** request, filter (genre, author or available), sort, and set a limit:

```bash
curl "http://localhost:4000/api/v1/books?genre=sci-fi&sort=-year&limit=3"
```

### Mission 07.6: break it on purpose

Get a **400** from the books collection, for example with `?limit=1000` or `?sort=colour`. Read the explanation in `detail`.

> **Try it** Answer these questions using only the API:
> 1. How many books did Ursula K. Le Guin write in the 1960s?
> 2. What is the oldest horror book?
> 3. How many books are currently not available?

## Key takeaways

- Filter → sort → paginate. `total` counts after filtering.
- Use query parameters to filter, sort with `-` for descending, and **follow server-provided links**.
- Offset pagination is simple; cursor pagination is robust (module 17).
- Strict validation of query parameters catches client bugs early.

Next: [Module 8: Authentication and authorization](08-auth.md).
