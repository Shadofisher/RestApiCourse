# Production readiness

"It works on my machine" is the start of the journey, not the end. A production API has to survive heavy traffic, abusive clients, partial outages and 3 a.m. incidents, and when something does go wrong, it has to tell you exactly what.

## A production deployment

![A production API deployment](../course/public/diagrams/19-production.svg)

| Component | Job |
|---|---|
| **API gateway** | TLS termination, authentication, rate limiting, request routing (Kong, AWS API Gateway, Apigee, NGINX) |
| **Load balancer** | Spreads traffic over instances; removes unhealthy ones using **health checks** |
| **Stateless instances** | Any instance can serve any request, so you can add more instances when traffic grows (horizontal scaling) |
| **Database / cache / queue** | State lives here, not in the instances |
| **Observability** | Logs, metrics, traces and alerts |

> **Key idea** Statelessness (a REST constraint from module 1) is what makes horizontal scaling possible. If instance 3 kept your session in memory, the load balancer could not send your next request to instance 1.

## Rate limiting

Rate limits protect your API from abuse, runaway scripts and accidental denial of service, and they let you share capacity fairly between customers.

![Token bucket](../course/public/diagrams/19-token-bucket.svg)

| Algorithm | How | Trade-off |
|---|---|---|
| Fixed window | Count requests per clock minute | Simple; allows 2× bursts at window edges |
| Sliding window | Count over the last 60 seconds | Smoother; a little more state |
| **Token bucket** | A bucket of N tokens refilled at R per second; each request takes one | Allows controlled bursts; the industry favourite |
| Leaky bucket | Requests drain at a fixed rate | Smooth output; queues bursts |

Tell clients where they stand on **every** response:

```http
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 3
X-RateLimit-Reset: 42
```

And when they exceed it: **`429 Too Many Requests`** + **`Retry-After`**. (The IETF is standardising `RateLimit` and `RateLimit-Policy` headers to replace the `X-` versions.)

## Observability: logs, metrics, traces

When something breaks in production, you can only fix what you can see.

### Structured logs

![Structured access log](../course/public/diagrams/19-observability.svg)

One JSON object per line can be searched, filtered and graphed by tools like Elasticsearch/Kibana, Datadog, Grafana Loki or CloudWatch. Free-text log lines cannot.

> **Warning** Never log passwords, tokens, API keys, full card numbers or other secrets. Log the **path without the query string** unless you are sure the query holds nothing sensitive.

### Correlation IDs

Generate an `X-Request-Id` at the edge (or accept a valid one from the gateway), include it in every log line, return it in the response, and **pass it on** to any service you call. One ID then follows a request through your whole system.

### Metrics: the four golden signals

| Signal | Question | Example metric |
|---|---|---|
| **Latency** | How slow? | p50, p95 and p99 response time |
| **Traffic** | How busy? | Requests per second |
| **Errors** | How broken? | Rate of 5xx (and of unexpected 4xx) |
| **Saturation** | How full? | CPU, memory, connection pool, queue depth |

### Health checks

- **Liveness** (`/health/live`): is the process alive? If not, restart it.
- **Readiness** (`/health/ready`): can it serve traffic? Is the DB connected and the cache warm? If not, stop sending it requests.

Health endpoints must be **fast**, must **time out** their own checks, and must return **503** when degraded.

## Resilience patterns

| Pattern | Protects against |
|---|---|
| **Timeouts** on every outbound call | Hung dependencies tying up all your workers |
| **Retries with backoff and jitter** (module 9) | Transient failures |
| **Circuit breaker** | Hammering a dependency that is already down |
| **Bulkheads** (separate pools) | One slow dependency starving the others |
| **Graceful degradation** | Serving cached or partial data instead of failing completely |
| **Graceful shutdown** | Dropping in-flight requests during a deploy: stop accepting, finish in-flight work, then exit |

## Security headers for APIs

| Header | Value |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` (HTTPS only) |

## The production checklist

- [ ] HTTPS only; HSTS
- [ ] Authentication on every non-public endpoint; authorization per function **and** per object
- [ ] Input validation; body size limits; page size caps
- [ ] Rate limiting, with `429` + `Retry-After`
- [ ] Consistent problem+json errors; no stack traces
- [ ] Structured logs with request IDs; no secrets in logs
- [ ] Metrics and alerts on the golden signals
- [ ] Liveness and readiness checks; graceful shutdown
- [ ] Timeouts on every outbound call
- [ ] OpenAPI published; changelog; deprecation policy
- [ ] Automated tests in CI (unit, integration, contract)
- [ ] Secrets in a secret manager, rotated regularly
- [ ] Backups, and a tested restore

## Hands-on missions (practice API)

### Mission 19.1: hit a rate limit

`/api/v1/limited` allows 5 requests per 10 seconds:

```bash
for i in 1 2 3 4 5 6 7; do curl -s -o /dev/null -w "%{http_code} " http://localhost:4000/api/v1/limited; done; echo
```

Then look at one 429 in full with `curl -i`. Find `Retry-After` and the `X-RateLimit-*` headers.

### Mission 19.2: survive a flaky endpoint

`/api/v1/flaky` fails twice with `503` + `Retry-After: 1`, then succeeds:

```bash
for i in 1 2 3; do curl -s -w " -> %{http_code}\n" http://localhost:4000/api/v1/flaky; sleep 1; done
```

This is exactly what `fetchWithRetry` from module 9 automates.

## Code project: production middleware

Implement five building blocks in `exercises/19-production/middleware.js`:

| Function | Job |
|---|---|
| `createRateLimiter({ capacity, refillPerSec, now, keyFn })` | Token bucket per key; `X-RateLimit-*` headers; 429 + `Retry-After` |
| `requestId(req, res)` | Reuse a valid incoming `X-Request-Id` or generate `req_<16 hex>`; set the header and `req.id` |
| `accessLog(req, res, { write })` | One JSON line when the response finishes; level from the status; **no secrets, no query string** |
| `securityHeaders(res)` | The five headers above |
| `createHealthHandler({ checks, timeoutMs })` | Runs checks in parallel with timeouts; 200 `ok` or 503 `degraded`; `Cache-Control: no-store` |

```bash
npm run check -- 19
```

See it running in the demo server:

```bash
npm run middleware-demo
```

<details>
<summary>💡 Hint: the token bucket</summary>

```js
let b = buckets.get(key) || { tokens: capacity, last: now() };
const t = now();
b.tokens = Math.min(capacity, b.tokens + ((t - b.last) / 1000) * refillPerSec);
b.last = t;
buckets.set(key, b);
if (b.tokens >= 1) { b.tokens -= 1; /* allowed */ }
else { const retryAfter = Math.max(1, Math.ceil((1 - b.tokens) / refillPerSec)); /* 429 */ }
```

</details>

## Key takeaways

- Stateless instances behind a load balancer scale horizontally; state lives in data stores.
- Rate limit (token bucket), and tell clients where they stand.
- Structured logs, request IDs, golden-signal metrics and health checks make problems visible.
- Timeouts, retries, circuit breakers and graceful shutdown keep partial failures partial.

Next, the finale: [Module 20: Capstone](20-capstone.md).
