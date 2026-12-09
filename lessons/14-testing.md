# Testing APIs

You have been passing other people's tests for five modules. Now **you** write the tests. How do you know your tests are any good? We find out with **mutation testing**: your suite must catch seven hidden bugs.

## Why test APIs?

An API is a **contract** that other teams and companies depend on. Tests are how you prove the contract holds today, and keep holding after every change. Good tests let you refactor fearlessly and deploy on a Friday (well, almost).

## The testing pyramid

![The testing pyramid](../course/public/diagrams/14-test-pyramid.svg)

| Level | What | Speed | In this course |
|---|---|---|---|
| **Unit** | Pure functions: validators, sorters, signature checks | ⚡ ms | Parts of module 19 |
| **Integration / API** | Start the real server in-memory, send **real HTTP requests** | 🚀 tens of ms | Every grader you have met |
| **Contract** | Do provider and consumer agree on shapes? (OpenAPI, Pact) | 🚀 | Module 16 |
| **End-to-end** | The whole system, including the UI | 🐢 seconds | Rarely, sparingly |

For APIs, **integration tests give the best value**: they exercise routing, parsing, validation, status codes and headers exactly as clients will.

## Anatomy of a good API test

```js
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');

describe('POST /notes', () => {
  it('creates a note: 201, Location, body', async () => {
    // Arrange: create the data this test needs (nothing shared!)
    const payload = { title: 'Hello', body: 'World' };

    // Act: make one real HTTP request
    const r = await api('POST', '/notes', payload);

    // Assert: status, headers, body... and side effects
    assert.equal(r.status, 201);
    assert.equal(r.headers.get('location'), `/notes/${r.body.id}`);
    assert.equal(r.body.title, 'Hello');
    const fetched = await api('GET', r.headers.get('location'));   // did it REALLY get stored?
    assert.deepEqual(fetched.body, r.body);
  });
});
```

### What to assert

| Check | Catches |
|---|---|
| **Exact status code** (`201`, not just "2xx") | A 200 where a 201 belongs |
| **Headers**: `Location`, `Content-Type`, `ETag`, `Allow` | Missing or broken contracts |
| **Body shape and values** | Wrong defaults, missing fields |
| **Side effects**: GET after DELETE, list after create | Operations that lie about success |
| **Negative paths**: 400, 404, 422 | Validation holes, crashes |
| **Boundaries**: empty, max length, page 2 | Off-by-one errors |

> **Tip** The most valuable tests are often the **negative** ones. Anyone can test that valid input works. The bugs hide in what happens with **invalid** input.

### Principles

- **Independent.** Each test creates its own data. Never depend on the order tests run in.
- **Deterministic.** No reliance on real time, randomness or the network. (The capstone injects a clock for exactly this reason.)
- **Fast.** Run the server in-memory on port 0 (a random free port).
- **Readable.** The test name states the behaviour: *"DELETE returns 204 and the note is really gone"*.

## Mutation testing: testing your tests

**Code coverage** only tells you that a line *ran* during the tests, not that the tests would *notice* if the line were wrong. **Mutation testing** answers the real question: *if there were a bug here, would my tests fail?*

![Mutation testing](../course/public/diagrams/14-mutation.svg)

A tool makes small changes ("mutants") to the code: flip a `>` to `>=`, return 200 instead of 201, skip a line. If your tests still pass, the mutant **survived**, which means you have found a blind spot. Tools like Stryker (JavaScript) and PIT (Java) automate this.

## Your project: test the Notes API

`exercises/14-testing/notes-api.js` is a small, **correct** Notes API with its spec at the top of the file. The grader secretly injects **7 different bugs**, one at a time.

Your test file, `exercises/14-testing/notes-api.test.js`, must:
1. **pass** against the correct API, and
2. **fail** against each of the 7 buggy versions.

The starter contains two example tests that pass, but catch nothing. Run the grader now to see all 7 mutants survive:

```bash
npm run check -- 14
```

Then write tests until every mutant is killed. Run your suite on its own with:

```bash
node --test exercises/14-testing/notes-api.test.js
```

> **Note** The bug names are visible on the Practice tab: this is a learning exercise, not a puzzle. But try writing a thorough suite from the **spec alone** first, then check how many mutants you killed. That is the real-world skill.

<details>
<summary>💡 Hint: a test that kills "delete does nothing"</summary>

```js
it('DELETE really removes the note', async () => {
  const n = (await api('POST', '/notes', { title: 'Doomed' })).body;
  assert.equal((await api('DELETE', `/notes/${n.id}`)).status, 204);
  assert.equal((await api('GET', `/notes/${n.id}`)).status, 404);
});
```

</details>

<details>
<summary>💡 Hint: catching the pagination bug</summary>

Create at least 4 notes, fetch `page=1&limit=2` and `page=2&limit=2`, and assert that no id appears on both pages.

</details>

## Beyond this course

- **Contract testing** with consumer-driven contracts (Pact), or by validating responses against OpenAPI.
- **Load testing** with k6, Gatling or autocannon: how many requests per second before latency explodes?
- **Fuzzing** with tools such as Schemathesis, which generate thousands of weird inputs from your OpenAPI spec.
- **Monitoring in production**: synthetic checks that call your API every minute.

## Key takeaways

- API integration tests start the real server and make real HTTP requests.
- Assert **status, headers, body and side effects**, and test the **negative** paths.
- Tests must be independent, deterministic and fast.
- **Mutation testing** measures whether your tests actually catch bugs.

🎉 **That completes Level 3: Building APIs!** Now on to the expert topics: [Module 15: Caching, concurrency and idempotency](15-caching-concurrency.md).
