# Using endpoints in your own applications

You can call endpoints from curl and from a script. But how do they fit into a **real application**, the kind with users, a web page, secrets, slow networks and things going wrong? In this module you build **Book Finder**, a working web app powered by the Bookshelf API, and learn the architecture professionals use to integrate third-party endpoints.

## Where endpoint calls live in a real app

![Where endpoint calls live](../course/public/diagrams/10-integration-architectures.svg)

| Pattern | Flow | Choose it when |
|---|---|---|
| **Frontend calls the API directly** | Browser → public API | The API is public, needs no secret key, and supports CORS (e.g. a public weather API with a domain-restricted key) |
| **Backend-for-frontend (BFF)** | Browser → *your* server → API | Almost always: secrets, data shaping, caching, aggregation |
| **Background job** | Scheduler → script → API | Syncing, imports, reports. Nobody is waiting on a page. |
| **Webhook consumer** | API → *your* endpoint | You need to react to events in real time (module 18) |

## The backend-for-frontend (BFF) pattern

![Backend-for-Frontend](../course/public/diagrams/10-bff.svg)

The browser never calls the Bookshelf API. It calls **your** small set of endpoints, designed exactly for your screens. Your BFF then calls the upstream endpoints. This gives you:

1. **Secrets stay secret.** Anything you ship to a browser is public. Press F12 and it is there. API keys and service tokens must live on the server.
2. **A contract you control.** Your UI depends on *your* JSON shape. If the upstream API renames a field, you fix one mapping function, not forty React components. Architects call this an **anti-corruption layer**.
3. **Fewer round trips.** One BFF call can combine several upstream endpoints. Mobile users on slow networks will thank you.
4. **No CORS problems.** The page and the BFF share an origin.
5. **Caching and rate control.** Popular searches are answered from memory, which keeps you inside upstream rate limits.
6. **Friendlier errors.** Upstream failures become messages your UI can show.

> **Real world** Netflix, SoundCloud and Spotify popularised the BFF pattern; many teams run one BFF per client type (web, iOS, Android). Next.js API routes, Remix loaders and SvelteKit server functions are BFFs too.

## Five integration skills

### 1. Map upstream data to your own view model

```js
// Upstream (Bookshelf) book: 9 fields, some irrelevant to the UI
// Your item: exactly what the card component needs
const toItem = (b) => ({
  id: b.id, title: b.title, author: b.author, year: b.year,
  genre: b.genre, available: b.available, label: `${b.title} (${b.year})`,
});
```

### 2. Call independent endpoints in parallel

![Parallel endpoint calls](../course/public/diagrams/10-parallel-calls.svg)

```js
const [book, reviews] = await Promise.all([
  call('GET', `/books/${id}`),
  call('GET', `/books/${id}/reviews`),
]);
```

### 3. Keep a service token, and reuse it

Log in once, cache the token until shortly before it expires, and attach it server-side. Logging in on every request is slow, and it can trip brute-force protection.

### 4. Cache what is safe to cache

GET results that many users ask for can live in memory for a few seconds. Even 30 seconds can remove most upstream calls for popular pages. Invalidate (clear) the cache when you write data.

### 5. Translate failures into your own error contract

| Upstream says | Your BFF returns | Why |
|---|---|---|
| connection refused / timeout | **502 Bad Gateway** `{ error: "…unavailable, try again later" }` | "I'm fine; my dependency isn't" |
| 404 | **404** `{ error: "Book not found" }` | Meaningful to the UI |
| 400 / 422 with `errors[]` | same status, `{ error, fields: ["rating"] }` | The form can highlight the field |
| anything else unexpected | **502** | Never leak upstream internals |

> **Tip** Always set a **timeout** on upstream calls (`AbortSignal.timeout(5000)`). Without one, a hung upstream ties up your server too, and failures cascade.

## Your project: Book Finder

The front end is **already built**: `exercises/10-integration/public/` holds a search page, genre filter, result cards, pagination, a detail panel and a review form. It only talks to these BFF endpoints, which **you** implement in `exercises/10-integration/server.js`:

| Your endpoint | Calls upstream | Returns to the browser |
|---|---|---|
| `GET /app/books?search=&genre=&page=` | `GET /books?q=&genre=&page=&limit=12` | `{ items: [toItem…], page, totalPages, total }` + `X-Cache: HIT/MISS` |
| `GET /app/books/:id` | `GET /books/:id` **and** `GET /books/:id/reviews` (parallel) | `{ book, reviews, reviewCount, averageRating }` |
| `POST /app/books/:id/reviews` | `POST /books/:id/reviews` with the **service token** | the created review |

The file walks you through five TODOs: the service token, search with caching, the detail aggregation, posting reviews, and error mapping. `call()` and the HTTP plumbing are provided.

### Run it and watch it work

1. Keep `npm start` running (it provides the Bookshelf API on :4000).
2. In a second terminal:

```bash
npm run book-finder
```

3. Open **http://localhost:5100**. Before you implement anything you will see friendly "not implemented" messages. After each TODO, refresh and watch the app come alive.
4. Open the **📡 Live requests** page in the course app. You can see your BFF calling the Bookshelf endpoints, and cache HITs causing *no* upstream call at all.
5. Open the browser's DevTools (F12) → **Network**. The browser only ever talks to `/app/*`, and no token appears anywhere.

### Grade it

```bash
npm run check -- 10
```

The grader starts a private Bookshelf API and your BFF, then checks shapes, parameter mapping, caching, parallel aggregation, token handling (including that the token never reaches the browser) and the error mapping, including a **dead upstream**.

<details>
<summary>💡 Hint: caching searches</summary>

Build the upstream query string with `URLSearchParams` and use **that string** as the cache key. Store `{ data, expires: Date.now() + cacheTtlMs }`. On a lookup, a hit is valid only while `expires > Date.now()`.

</details>

<details>
<summary>💡 Hint: average rating to one decimal</summary>

`Math.round(sum / count * 10) / 10`, and `null` when `count === 0`.

</details>

## Going further (optional)

- Add **debouncing** to the search box: wait until the user stops typing for 300 ms before searching.
- Show a **stale-while-revalidate** result: serve the cached value instantly and refresh it in the background.
- Add a **circuit breaker**: after 5 upstream failures in a row, fail fast for 30 seconds instead of waiting for timeouts.

## Key takeaways

- In real apps, endpoint calls usually live in a **backend-for-frontend**, not in the browser.
- The BFF **owns the contract** with its UI: it maps, aggregates, caches and translates errors.
- **Secrets never reach the browser.** Service tokens are fetched, cached and used server-side.
- Parallelise independent calls, time out slow ones, and turn upstream failure into 502.

🎉 **That completes Level 2: Consuming APIs!** Now you switch sides: [Module 11: Build your first REST API](11-build-your-first-api.md).
