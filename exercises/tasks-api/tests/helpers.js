'use strict';
// Test helper: starts YOUR Tasks API in-memory on a random port and gives tests an easy HTTP client.
const path = require('node:path');

const target = process.env.TRAINER_SOLUTIONS
  ? path.join(__dirname, '..', '..', '..', 'solutions', 'tasks-api', 'server.js')
  : path.join(__dirname, '..', 'server.js');

async function startApp(options = {}) {
  delete require.cache[require.resolve(target)];
  const { createApp } = require(target);
  const server = createApp(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  /** api('POST', '/tasks', { body, headers, raw }) -> { status, headers, body, text } */
  async function api(method, urlPath, { body, headers = {}, raw } = {}) {
    const init = { method, headers: { ...headers } };
    if (raw !== undefined) init.body = raw;
    else if (body !== undefined) {
      init.body = JSON.stringify(body);
      if (!Object.keys(init.headers).some((h) => h.toLowerCase() === 'content-type')) init.headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(base + urlPath, init);
    const text = await res.text();
    let parsed = text;
    if (/json/.test(res.headers.get('content-type') || '') && text) {
      try { parsed = JSON.parse(text); } catch { /* leave as text */ }
    }
    return { status: res.status, headers: res.headers, body: parsed, text };
  }

  const stop = () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); });
  return { server, base, api, stop };
}

module.exports = { startApp };
