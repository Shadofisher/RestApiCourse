# Design review: the "LibraryHub" API

A junior team has shipped the first version of an API for a library app. You have been asked to review it **before** the mobile team starts building against it.

**Your task:** list every problem you can find (aim for 15 or more), explain *why* each is a problem, and propose a better design. Then discuss it with a colleague or your instructor: design review is a conversation, and there is rarely only one right answer.

---

## Endpoints

```text
GET    /api/getAllBooks
GET    /api/getBook?id=17
POST   /api/books/create
POST   /api/books/update          body: { "id": 17, "Title": "...", ... }
GET    /api/books/delete/17
GET    /api/Members
POST   /api/members/17/borrowBook?book=4
GET    /api/searchBooks/dune
POST   /api/login?username=ada&password=secret123
```

## Example responses

`GET /api/getBook?id=999`

```http
HTTP/1.1 200 OK
Content-Type: text/html

{"success": false, "error": "Book not found"}
```

`GET /api/getAllBooks`, which returns all 40,000 books in a single response:

```json
[
  { "BookID": 1, "Title": "Dune", "author_name": "Frank Herbert", "published": "12/01/1965", "price": 9.99, "available": "Y" },
  ...
]
```

`POST /api/books/create` with an invalid year:

```http
HTTP/1.1 500 Internal Server Error

TypeError: Cannot read properties of undefined (reading 'year')
    at createBook (/srv/libraryhub/src/books.js:88:23)
    at /srv/libraryhub/node_modules/express/lib/router/layer.js:95:5
```

`POST /api/members/17/borrowBook?book=4` when the book is already on loan:

```http
HTTP/1.1 200 OK

{"success": true, "message": "Book is not available"}
```

## Other facts

- The API key for the admin dashboard is `ADMIN-KEY-123`, and it is embedded in the JavaScript of the public website.
- Any logged-in member can call `GET /api/members/{id}` for *any* id and see that member's address and phone number.
- The team plans to rename `Title` to `title` next week "since nobody should be using it yet".
- There is no documentation; the mobile team is told to "read the code".
