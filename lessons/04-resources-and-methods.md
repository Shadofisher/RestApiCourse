# Resources, URIs and methods (CRUD)

So far you have only *read* data. Now you will create, change and delete it, and learn why REST uses exactly these methods with these meanings.

## Resources and collections

REST models everything as **resources**. Resources come in two flavours:

- a **collection**: `/books`, the set of all books
- an **item** (or *member*): `/books/3`, one particular book

![Collections, items and nested resources](../course/public/diagrams/04-nested-resources.svg)

### URI design rules of thumb

| Do | Don't |
|---|---|
| Use **nouns**: `/books` | Use verbs: `/getBooks`, `/createBook` |
| Use **plural** collections: `/books/3` | Mix `/book/3` and `/books` |
| Use **lowercase** and hyphens: `/order-items` | `/OrderItems`, `/order_items` (pick one style and stick to it) |
| Nest to show ownership: `/books/3/reviews` | Nest deeply: `/a/1/b/2/c/3/d/4` |
| Let the **method** be the verb | Put actions in query strings: `?action=delete` |

## CRUD and the HTTP methods

Almost every application needs to **C**reate, **R**ead, **U**pdate and **D**elete data (CRUD). REST maps CRUD onto HTTP methods:

![CRUD mapped onto HTTP methods](../course/public/diagrams/04-crud-mapping.svg)

### POST: create

`POST` to a **collection** asks the server to create a new member. The **server** picks the id. A successful create returns **`201 Created`**, a **`Location`** header with the new resource's URL, and usually the created representation.

### GET: read

`GET` retrieves a representation. It must never change anything. Crawlers, browsers and caches assume GET is harmless.

### PUT: replace

`PUT` sends the **complete** new state of a resource. Fields you leave out are reset to their defaults, as if you had uploaded a fresh copy.

### PATCH: partial update

`PATCH` sends **only the changes**. Everything else stays as it was. Most real-world "edit" screens use PATCH.

### DELETE: remove

`DELETE` removes the resource. Success is usually **`204 No Content`**, which means it worked and there is deliberately no body.

> **Analogy** PUT is replacing a whole page of a document with a new page. PATCH is using correction fluid on one word.

## Safe and idempotent: the two properties that matter

**Safe** means the request does not change server state. GET, HEAD and OPTIONS are safe.

**Idempotent** means that sending the request *N* times leaves the server in the **same state** as sending it once.

![Idempotency](../course/public/diagrams/04-idempotency.svg)

| Method | Safe | Idempotent | Why it matters |
|---|---|---|---|
| GET | ✔ | ✔ | Can be cached, prefetched, retried freely |
| PUT | ✘ | ✔ | Safe to **retry** after a timeout: same final state |
| DELETE | ✘ | ✔ | Retrying is harmless: it is still deleted |
| PATCH | ✘ | usually | `{"available": false}` is idempotent; "add 1 to stock" is not |
| POST | ✘ | ✘ | Retrying may create **duplicates**! (Module 15 fixes this.) |

> **Real world** Network failures happen. Your request may have reached the server even though you never got the response. Idempotency tells a client whether it can **safely retry**. Payment providers built whole features around this (`Idempotency-Key`, module 15).

> **Note** Idempotency is about **server state**, not identical responses. The first `DELETE /books/5` returns 204 and the second returns 404, but after both, book 5 does not exist. That is idempotent.

## Authentication, just enough for now

Reading books is public, but changing them requires a **token**. You will learn authentication properly in module 8. For now, here is the recipe.

### Getting a token

```bash
curl -X POST http://localhost:4000/api/v1/auth/token \
  -H "Content-Type: application/json" \
  -d '{"username": "editor", "password": "editor123"}'
```

```json
{ "access_token": "tok_3fa1c0…", "token_type": "Bearer", "expires_in": 3600, "role": "editor" }
```

Save it in a shell variable so you do not have to paste it every time (bash / Git Bash):

```bash
TOKEN=tok_paste_your_token_here
echo $TOKEN
```

Then send it with every protected request as an `Authorization` header:

```bash
-H "Authorization: Bearer $TOKEN"
```

> **Tip** Shortcut: `TOKEN=$(node trainer.js token editor)` fetches a token and stores it in one go. In the **Playground**, use the **🔑 Auth helper** tab: one click adds the header for you.

| Account | Password | Can |
|---|---|---|
| `reader` | `reader123` | read, write reviews |
| `editor` | `editor123` | + create and update books |
| `admin` | `admin123` | + delete books |

## Hands-on missions

### Mission 04.1: get an editor token

Run the token request above as **editor** (or admin). Store the token in `TOKEN`.

### Mission 04.2: create a book (POST → 201)

```bash
curl -i -X POST http://localhost:4000/api/v1/books \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Kindred", "author": "Octavia E. Butler", "year": 1979, "genre": "sci-fi"}'
```

Check the three signs of a proper create:
- status `201 Created`
- a `Location: /api/v1/books/25` header
- the body with the server-assigned `id`, plus `createdAt`, and defaults such as `"available": true`

Then `GET` the Location URL to prove it exists.

### Mission 04.3: partially update it (PATCH → 200)

Use **your** new book's id:

```bash
curl -i -X PATCH http://localhost:4000/api/v1/books/25 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"available": false}'
```

Only `available` and `updatedAt` change. Everything else is untouched.

### Mission 04.4: replace it (PUT → 200)

```bash
curl -i -X PUT http://localhost:4000/api/v1/books/25 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Kindred (25th anniversary)", "author": "Octavia E. Butler", "year": 1979, "genre": "sci-fi"}'
```

Look at `available` in the response: it is back to `true`. You did not send it, and **PUT replaces everything**. Now try a PUT with only `{"title": "x"}` and read the 422 error.

### Mission 04.5: prove DELETE is idempotent

Deleting needs **admin**:

```bash
ADMIN=$(node trainer.js token admin)
curl -i -X DELETE http://localhost:4000/api/v1/books/25 -H "Authorization: Bearer $ADMIN"
curl -i -X DELETE http://localhost:4000/api/v1/books/25 -H "Authorization: Bearer $ADMIN"
```

The first returns **204**, the second **404**. The final state is the same: idempotent.

### Mission 04.6: create a nested resource

Reviews live **under** a book. Any logged-in user can write one:

```bash
curl -i -X POST http://localhost:4000/api/v1/books/9/reviews \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"rating": 5, "comment": "In a hole in the ground..."}'
```

Notice the `Location` header: `/api/v1/books/9/reviews/5`. The child's URL includes its parent.

> **Tip** Made a mess? **↺ Reset practice data** (or `npm run reset`) restores the original 24 books.

## Common mistakes

| You did | You got | Because |
|---|---|---|
| Forgot `Content-Type: application/json` | 415 | The server will not guess the format |
| Forgot the token | 401 | Writes are protected |
| Deleted with an editor token | 403 | Editors may not delete; admins may |
| Sent `"year": "1979"` | 422 | A string is not an integer |
| Sent an `id` in the POST body | ignored | The server owns ids |

## Key takeaways

- **POST** creates (201 + Location), **GET** reads, **PUT** replaces, **PATCH** modifies, **DELETE** removes (204).
- **Safe** = no side effects. **Idempotent** = repeating is harmless. POST is neither.
- Resources are nouns, collections are plural, and nesting shows ownership.

Next: [Module 5: Status codes and error handling](05-status-codes.md).
