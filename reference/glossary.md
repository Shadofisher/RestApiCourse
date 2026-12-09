# Glossary

| Term | Meaning |
|---|---|
| **API** | Application Programming Interface: a contract that lets programs use each other |
| **API gateway** | A front door for APIs that handles TLS, auth, rate limits and routing |
| **API key** | A secret string that identifies a calling application |
| **Authentication (AuthN)** | Proving who you are → failure is 401 |
| **Authorization (AuthZ)** | Deciding what you may do → failure is 403 |
| **Backend-for-frontend (BFF)** | A server built for one UI; it calls other APIs on the UI's behalf |
| **Base URL** | The common prefix of all endpoints, e.g. `http://localhost:4000/api/v1` |
| **Bearer token** | A credential sent as `Authorization: Bearer <token>`; whoever holds it is authenticated |
| **BOLA** | Broken Object Level Authorization: accessing other users' objects by changing an id (OWASP API1) |
| **Body / payload** | The data part of a request or response |
| **Breaking change** | A change that makes existing clients fail |
| **Cache** | A stored copy of a response, reused to save time and bandwidth |
| **Circuit breaker** | Stops calling a failing dependency for a while, failing fast instead |
| **Client** | The program that sends requests |
| **Collection** | A resource that contains other resources, e.g. `/books` |
| **Content negotiation** | Choosing a representation format using `Accept` / `Content-Type` |
| **Contract test** | Checks that a provider and its consumers agree on request/response shapes |
| **CORS** | Cross-Origin Resource Sharing: browser rules for calling another origin |
| **Correlation ID** | An ID (`X-Request-Id`) that follows one request through every log and service |
| **CRUD** | Create, Read, Update, Delete |
| **Cursor pagination** | Paging with an opaque "continue after here" token |
| **Deprecation** | Announcing that something will be removed; still works for now |
| **Endpoint** | HTTP method + path template (+ contract), e.g. `GET /books/{id}` |
| **ETag** | An identifier for one version of a representation |
| **Exponential backoff** | Waiting longer after each failed retry (1s, 2s, 4s…) |
| **Handler** | The server function that processes one endpoint |
| **HATEOAS** | Hypermedia As The Engine Of Application State: clients navigate via links in responses |
| **Header** | A `Name: value` metadata line in a request or response |
| **HMAC** | Hash-based Message Authentication Code: a keyed signature used for webhooks |
| **HTTP** | HyperText Transfer Protocol: the request/response protocol of the web |
| **HTTPS** | HTTP encrypted with TLS |
| **Idempotent** | Repeating the request leaves the same server state as doing it once |
| **Idempotency key** | A client-chosen key that makes a POST safely retryable |
| **Integration test** | A test that runs the real server and sends real HTTP requests |
| **Jitter** | Randomness added to retry delays so clients do not retry in lockstep |
| **JSON** | JavaScript Object Notation: the standard API data format |
| **JWT** | JSON Web Token: a signed, base64url-encoded token carrying claims |
| **Latency** | How long a request takes |
| **Load balancer** | Distributes requests across several server instances |
| **localhost** | "This computer" (127.0.0.1) |
| **Mass assignment** | Copying unchecked client fields into your model (OWASP API3) |
| **Media type / MIME type** | A format identifier such as `application/json` |
| **Middleware** | Code that runs for every request around the handlers (logging, auth…) |
| **Mutation testing** | Injecting deliberate bugs to check that tests catch them |
| **OAuth 2.0** | The standard framework for delegated authorization |
| **Offset pagination** | Paging with `page`/`offset` and `limit` |
| **OpenAPI** | A machine-readable format describing HTTP APIs (formerly Swagger) |
| **Optimistic concurrency** | Detecting conflicting edits with versions (`If-Match` → 412) instead of locks |
| **OWASP** | The Open Worldwide Application Security Project; publishes the API Security Top 10 |
| **Path parameter** | A placeholder in the path that identifies a resource: `/books/{id}` |
| **Polling** | Repeatedly asking for a status until it changes |
| **Port** | A number that selects a program on a host (`:4000`) |
| **Problem details** | The RFC 9457 standard JSON error format (`application/problem+json`) |
| **Query parameter** | `?key=value` after the path; refines a request |
| **Rate limiting** | Capping how many requests a client may make per period |
| **Representation** | A snapshot of a resource's state in a format such as JSON |
| **Resource** | Anything with an identity that an API exposes: a book, a user, a collection |
| **REST** | REpresentational State Transfer: an architectural style built on resources and HTTP |
| **RFC** | "Request for Comments": an Internet standards document from the IETF |
| **Route** | A server-side mapping from method + path pattern to a handler |
| **Safe method** | A method that does not change server state (GET, HEAD, OPTIONS) |
| **SDK** | Software Development Kit: a client library for an API |
| **Server** | The program that receives requests and sends responses |
| **Stateless** | The server keeps no per-client session between requests |
| **Status code** | The 3-digit result of a request (200, 404, 500…) |
| **Sunset** | The date after which a deprecated API may stop working |
| **Token bucket** | A rate-limiting algorithm that allows bursts and refills at a steady rate |
| **Tolerant reader** | A client that ignores fields it does not understand |
| **URI / URL** | Identifier / locator of a resource: `http://host/path?query` |
| **Versioning** | Running multiple incompatible versions of an API side by side |
| **Webhook** | An HTTP callback: the provider POSTs events to your URL |
