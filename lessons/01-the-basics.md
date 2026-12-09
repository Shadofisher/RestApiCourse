# The basics: the web, clients, servers, JSON and APIs

Before we talk about REST we need a shared picture of how programs talk to each other over a network. This module assumes **no prior knowledge**. If you already know some of it, skim, but do the missions: they set up habits you will use all course.

## Programs talking to programs

Every time you check the weather on your phone, the weather app does **not** contain the forecast. It asks another computer for it, gets an answer, and shows it to you. Two programs talked, and you only saw the result.

That conversation has two sides:

- The **client** is the program that **asks**: a browser, a mobile app, a script, or even another server.
- The **server** is the program that **answers**. It usually runs on a computer in a data centre and often talks to a **database**.

![Clients and servers](../course/public/diagrams/01-client-server.svg)

> **Key idea** The client always starts the conversation. A server never phones you out of the blue (except with webhooks, a twist you will learn in module 18).

### The request–response cycle

The conversation follows a strict pattern: one **request** in, one **response** out.

![The request-response cycle](../course/public/diagrams/01-request-response.svg)

The rules of that conversation are called **HTTP** (HyperText Transfer Protocol). Your browser speaks HTTP every time you open a web page. Web APIs use exactly the same protocol, except the answer is data for a program instead of a page for a human.

### Where is the server? Hosts, ports and `localhost`

To reach a server you need its **address**:

- the **host**: a domain name like `api.github.com`, or an IP address like `140.82.112.6`
- the **port**: a number that picks which program on that machine you mean. Web servers usually use 443 (HTTPS) or 80 (HTTP). Development servers often use 3000, 4000, 5000…

`localhost` is a special host name that means **this very computer**. In this course the "server" is a program running on your own PC, so your requests travel only a few millimetres!

## Your first tool: the terminal

Developers talk to APIs with a terminal tool called **curl**. If you have never used a terminal, here is how to read a command:

![Reading a terminal command](../course/public/diagrams/01-terminal.svg)

Open a terminal in the course folder (see module 0), with `npm start` running in another one, and type:

```bash
curl http://localhost:4000/api/v1
```

You will see a block of text in curly braces come back. That is your first API response. 🎉

> **Tip** Using Windows without Git Bash? Click **▶ Try in Playground** above the command. The Playground does the same thing in your browser.

## JSON: the language of APIs

The text that came back is **JSON** (JavaScript Object Notation). It is the most common format for API data because both humans and programs can read it easily.

![Anatomy of JSON](../course/public/diagrams/01-json-anatomy.svg)

JSON has only **six kinds of value**:

| Type | Example | Notes |
|---|---|---|
| string | `"Dune"` | Always **double** quotes |
| number | `1965`, `4.5`, `-3` | No quotes |
| boolean | `true`, `false` | No quotes, lowercase |
| null | `null` | "no value" |
| array | `["a", "b"]` | Ordered list in `[ ]` |
| object | `{"title": "Dune"}` | Key/value pairs in `{ }`; keys are strings |

### The four JSON mistakes everyone makes

```json
{ title: "Dune" }            ✘ keys need double quotes
{ 'title': 'Dune' }          ✘ single quotes are not JSON
{ "title": "Dune", }         ✘ no comma after the last item
{ "year": "1965" }           ⚠ valid, but it is a STRING, not a number
```

> **Try it** Write, on paper or in your editor, the JSON for a person with a name, an age, whether they are a student, and a list of two hobbies. Then compare:
>
> `{"name": "Ada", "age": 36, "student": false, "hobbies": ["maths", "poetry"]}`

### Reading JSON from a real API

Fetch one book:

```bash
curl http://localhost:4000/api/v1/books/3
```

```json
{
  "id": 3,
  "title": "Dune",
  "author": "Frank Herbert",
  "year": 1965,
  "genre": "sci-fi",
  "isbn": "978-0-0000-0003-0",
  "available": true,
  "createdAt": "2025-01-01T00:00:00.000Z",
  "updatedAt": "2025-01-01T00:00:00.000Z"
}
```

Can you name the type of every value? (`createdAt` is a **string** that holds a date in the ISO 8601 format, the standard way to send dates in APIs.)

## So what is an API?

**API** stands for **Application Programming Interface**: a defined way for one program to use another.

![An API is the waiter and the menu](../course/public/diagrams/01-api-waiter.svg)

The menu is the **contract**: what you can ask for, how to ask, and what you will get back. You do not need to know how the kitchen works. The kitchen can even be rebuilt completely, and as long as the menu stays the same, customers are unaffected. That separation is the whole point of an API.

### APIs are everywhere

| You do this… | …and behind the scenes an app calls an API |
|---|---|
| Pay in an online shop | The shop's server calls a payment API (Stripe, Adyen, PayPal) |
| "Sign in with Google" | The site calls Google's OAuth API |
| See a map in a delivery app | The app calls a maps API for tiles and routes |
| Get a parcel tracking update | The shop calls the courier's tracking API |
| Ask an AI assistant a question in an app | The app calls a language-model API |

### Kinds of API

The word "API" is broad. This course is about **web APIs**: APIs you call over HTTP.

| Style | In one line | Typical use |
|---|---|---|
| **REST** | Resources at URLs, manipulated with HTTP methods | The large majority of public web APIs ← **this course** |
| GraphQL | One endpoint; the client sends a query describing exactly the data it wants | Complex front ends (GitHub, Shopify) |
| gRPC | Binary, contract-first remote procedure calls | Fast service-to-service traffic inside companies |
| SOAP | XML messages with strict contracts | Older enterprise and banking systems |
| Webhooks | The server calls *you* when something happens | Event notifications (module 18) |

## What makes an API "RESTful"?

**REST** (REpresentational State Transfer) is an *architectural style* described by Roy Fielding in his PhD dissertation in 2000. It is a set of constraints. An API that follows them gets scalability, simplicity and evolvability "for free".

![The six REST constraints](../course/public/diagrams/01-rest-constraints.svg)

The three ideas you will use every day:

1. **Resources.** Everything is a *thing* with an address (a **URI**): `/books` (the collection) and `/books/3` (one book).
2. **Representations.** You never receive "the book itself", only a **representation** of its current state, usually JSON. The same book could also be sent as CSV or XML (module 6).
3. **Uniform interface.** Every resource is handled with the same small set of HTTP methods: `GET` to read, `POST` to create, `PUT`/`PATCH` to change, `DELETE` to remove (module 4).

> **Analogy** In a library every item has a shelf mark (URI). Whatever the item, you do the same few things with it: look it up, borrow it, return it, or catalogue a new one. You never need a special procedure per book.

## Meet the Bookshelf Practice API

For most of this course you will work with the **Bookshelf API** running on your PC at `http://localhost:4000/api/v1`. It is small but behaves like a real production API: authentication, validation, pagination, caching headers, rate limits, webhooks and more.

> **Real world** The Bookshelf API's conventions (problem+json errors, `Link` headers, ETags, `Idempotency-Key`, `Deprecation` headers) are copied from widely used real APIs such as GitHub, Stripe and Zalando. Habits you build here transfer directly.

## Hands-on missions

Make sure `npm start` is running. Then complete these three missions, with **curl** or with the **Playground**.

### Mission 01.1: discover the API

Well-designed APIs have an entry point that tells you what is available. Ask for it:

```bash
curl http://localhost:4000/api/v1
```

Look at the response. Find the training accounts and the list of `links`. Those are the API's resources.

### Mission 01.2: fetch a collection

```bash
curl http://localhost:4000/api/v1/books
```

Questions to answer for yourself:
- How many books are in `data`? How many exist in total (look at `meta.total`)?
- Why do you think the API does not return all 24 at once?

### Mission 01.3: fetch one resource by its URI

Pick any id you saw and fetch that one book:

```bash
curl http://localhost:4000/api/v1/books/3
```

Now try one that does not exist, such as `/api/v1/books/999`. What changed in the response? (We decode it in module 5.)

> **Tip** Watch the terminal where `npm start` runs, or the **📡 Live requests** page: every request you send appears there instantly.

Then open the **Practice & check** tab and press **✅ Check my work**.

## Key takeaways

- A **client** sends a **request**; a **server** sends back a **response**. The protocol is **HTTP**.
- **JSON** is the standard data format: objects `{}`, arrays `[]`, strings in double quotes, numbers, booleans and null.
- An **API** is a contract that lets programs use each other without knowing each other's internals.
- **REST** organises an API around **resources** with **URIs**, transferred as **representations** and manipulated through a **uniform interface** of HTTP methods.

Next: [Module 2: Anatomy of an HTTP request and response](02-http-anatomy.md), where we open up those messages and look at every part.
