'use strict';
/**
 * Generates every course diagram as an SVG into course/public/diagrams/.
 *   npm run diagrams
 */
const fs = require('node:fs');
const path = require('node:path');
const { C, svg, text, box, arrow, path: p, labelChip, note, sequence, x, MONO } = require('./lib');

const OUT = path.join(__dirname, '..', 'public', 'diagrams');
fs.mkdirSync(OUT, { recursive: true });
const D = {};

/** Dark code panel with coloured lines and callout notes on the right. */
function annotated({ title, lines, width = 980, codeWidth = 520 }) {
  const top = title ? 56 : 20;
  const lh = 30;
  const h = top + lines.length * lh + 40;
  let s = `<rect x="24" y="${top}" width="${codeWidth}" height="${lines.length * lh + 20}" rx="12" fill="#0f172a"/>`;
  lines.forEach((l, i) => {
    const cy = top + 22 + i * lh;
    s += `<text x="44" y="${cy}" dominant-baseline="middle" font-family="${MONO}" font-size="14.5" fill="${l.color || '#e2e8f0'}" xml:space="preserve">${x(l.t)}</text>`;
    if (l.note) {
      const nx = codeWidth + 64;
      s += `<line x1="${codeWidth + 14}" y1="${cy}" x2="${nx - 6}" y2="${cy}" stroke="${l.color || C.slate}" stroke-width="1.6" stroke-dasharray="3 3"/>`;
      s += `<circle cx="${codeWidth + 14}" cy="${cy}" r="4" fill="${l.color || C.slate}"/>`;
      s += text(nx, cy, l.note, { anchor: 'start', size: 13.5, color: C.ink });
    }
  });
  return svg(width, h, s, { title });
}

// ============================================================== Module 01: basics
D['01-client-server'] = (() => {
  let s = '';
  s += box(30, 80, 170, 70, 'Web browser', { color: C.blue, sub: 'Chrome, Edge…' });
  s += box(30, 170, 170, 70, 'Mobile app', { color: C.blue, sub: 'iOS / Android' });
  s += box(30, 260, 170, 70, 'Script / service', { color: C.blue, sub: 'Node, Python, cron' });
  s += text(115, 360, 'CLIENTS (they ask)', { size: 13, bold: true, color: C.blue });
  s += `<ellipse cx="420" cy="205" rx="120" ry="80" fill="${C.slateSoft}" stroke="${C.line}" stroke-width="2"/>`;
  s += text(420, 195, 'The Internet', { size: 16, bold: true }) + text(420, 220, 'HTTP over TCP/IP', { size: 12.5, color: C.muted });
  s += box(640, 140, 180, 130, 'Server', { color: C.purple, sub: 'runs the API code', icon: '🖥️' });
  s += text(730, 300, 'SERVER (it answers)', { size: 13, bold: true, color: C.purple });
  s += box(870, 160, 110, 90, 'Database', { color: C.orange, icon: '🗄️' });
  for (const y of [115, 205, 295]) s += arrow(205, y, 300, 205 + (y - 205) * 0.3, { color: C.blue });
  s += arrow(542, 190, 634, 190, { color: C.blue, label: 'request', mono: false });
  s += arrow(634, 225, 542, 225, { color: C.green, label: 'response', mono: false, dy: 16 });
  s += arrow(822, 205, 866, 205, { color: C.orange, both: true });
  return svg(1000, 390, s, { title: 'Clients and servers: who asks, who answers' });
})();

D['01-request-response'] = sequence({
  title: 'One request, one response: the heartbeat of every API',
  actors: [{ name: 'Client', sub: 'your app / curl', color: C.blue }, { name: 'Server', sub: 'Bookshelf API', color: C.purple }],
  colGap: 420,
  steps: [
    { from: 0, to: 1, label: ['GET /api/v1/books/3 HTTP/1.1', 'Host: localhost:4000', 'Accept: application/json'] },
    { from: 1, to: 1, label: ['finds book 3', 'turns it into JSON'], color: C.purple },
    { from: 1, to: 0, dashed: true, label: ['HTTP/1.1 200 OK', 'Content-Type: application/json', '{"id":3,"title":"Dune", …}'] },
    { note: 'The connection is now idle. The server remembers nothing about this exchange (stateless).', over: [0, 1] },
  ],
});

D['01-api-waiter'] = (() => {
  let s = '';
  s += box(40, 90, 200, 110, 'You (customer)', { color: C.blue, icon: '🧑', sub: '= the client app' });
  s += box(390, 90, 200, 110, 'Waiter + menu', { color: C.teal, icon: '📋', sub: '= the API' });
  s += box(740, 90, 200, 110, 'Kitchen', { color: C.purple, icon: '👩‍🍳', sub: '= server + database' });
  s += arrow(244, 125, 384, 125, { color: C.blue, label: 'order from the menu', mono: false });
  s += arrow(384, 170, 244, 170, { color: C.green, label: 'your meal', mono: false, dy: 16 });
  s += arrow(594, 125, 734, 125, { color: C.teal, label: 'ticket', mono: false });
  s += arrow(734, 170, 594, 170, { color: C.green, label: 'dish', mono: false, dy: 16 });
  s += note(160, 240, 660, 56, ['You never walk into the kitchen. You only use what the menu offers,', 'in the format it expects. That menu is the API\'s contract.'], { size: 13.5 });
  return svg(980, 320, s, { title: 'Analogy: an API is the waiter and the menu' });
})();

D['01-json-anatomy'] = annotated({
  title: 'Anatomy of JSON (JavaScript Object Notation)',
  lines: [
    { t: '{', color: '#e2e8f0', note: '{ } an OBJECT: unordered key/value pairs' },
    { t: '  "id": 3,', color: '#f8bd7a', note: 'number (no quotes)' },
    { t: '  "title": "Dune",', color: '#a5d6a7', note: 'string: ALWAYS double quotes' },
    { t: '  "available": true,', color: '#c4b5fd', note: 'boolean: true / false (no quotes)' },
    { t: '  "isbn": null,', color: '#c4b5fd', note: 'null = "no value"' },
    { t: '  "tags": ["classic", "desert"],', color: '#7dd3fc', note: '[ ] an ARRAY: ordered list of values' },
    { t: '  "author": {', color: '#e2e8f0', note: 'objects can nest inside objects' },
    { t: '    "name": "Frank Herbert"', color: '#a5d6a7', note: 'keys are strings in double quotes' },
    { t: '  }', color: '#e2e8f0', note: 'no comma after the LAST item!' },
    { t: '}', color: '#e2e8f0' },
  ],
});

D['01-rest-constraints'] = (() => {
  const items = [
    ['Client-server', 'UI and data storage evolve separately', C.blue],
    ['Stateless', 'every request carries all it needs', C.purple],
    ['Cacheable', 'responses say if they can be reused', C.green],
    ['Uniform interface', 'resources, URIs, standard methods,\nrepresentations, links', C.orange],
    ['Layered system', 'proxies, gateways and caches can sit in between', C.teal],
    ['Code on demand', '(optional) server can send code, e.g. JavaScript', C.slate],
  ];
  let s = '';
  items.forEach(([t, d, c], i) => {
    const bx = 30 + (i % 3) * 315;
    const by = 60 + Math.floor(i / 3) * 130;
    s += box(bx, by, 295, 110, null, { color: c });
    s += text(bx + 22, by + 30, `${i + 1}`, { size: 24, bold: true, color: c, anchor: 'start' });
    s += text(bx + 54, by + 32, t, { size: 16, bold: true, anchor: 'start' });
    s += text(bx + 22, by + 72, d.split('\n'), { size: 13, color: C.muted, anchor: 'start' });
  });
  return svg(990, 330, s, { title: 'The six REST constraints (Roy Fielding, 2000)' });
})();

D['01-terminal'] = annotated({
  title: 'Reading a terminal command',
  width: 1000, codeWidth: 560,
  lines: [
    { t: '$ curl -i http://localhost:4000/api/v1/books/3', color: '#fcd34d', note: '"$" is the prompt: do NOT type it' },
    { t: '  ^^^^ ^^ ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^', color: '#64748b' },
    { t: '  |    |  the URL (an argument)', color: '#7dd3fc', note: 'arguments: what the program works on' },
    { t: '  |    an option / flag (-i = show headers)', color: '#f9a8d4', note: 'flags start with - or --' },
    { t: '  the program to run', color: '#a5d6a7', note: 'press Enter to run it' },
  ],
});

// ============================================================== Module 02: HTTP
D['02-request-anatomy'] = annotated({
  title: 'Anatomy of an HTTP request',
  lines: [
    { t: 'POST /api/v1/books?notify=true HTTP/1.1', color: '#fcd34d', note: 'REQUEST LINE: method · target (path + query) · version' },
    { t: 'Host: localhost:4000', color: '#7dd3fc', note: 'HEADERS: metadata as "Name: value"' },
    { t: 'Content-Type: application/json', color: '#7dd3fc', note: 'format of the body I am sending' },
    { t: 'Accept: application/json', color: '#7dd3fc', note: 'format I want back' },
    { t: 'Authorization: Bearer tok_9f2c…', color: '#7dd3fc', note: 'who I am' },
    { t: '', note: 'BLANK LINE: headers end here' },
    { t: '{"title":"Kindred","author":"Octavia E. Butler",', color: '#a5d6a7', note: 'BODY (optional): the data itself' },
    { t: ' "year":1979,"genre":"sci-fi"}', color: '#a5d6a7' },
  ],
});

D['02-response-anatomy'] = annotated({
  title: 'Anatomy of an HTTP response',
  lines: [
    { t: 'HTTP/1.1 201 Created', color: '#86efac', note: 'STATUS LINE: version · status code · reason' },
    { t: 'Content-Type: application/json; charset=utf-8', color: '#7dd3fc', note: 'format of the body' },
    { t: 'Location: /api/v1/books/25', color: '#7dd3fc', note: 'where the new resource lives' },
    { t: 'ETag: "a41f09c2e1b7d3f0"', color: '#7dd3fc', note: 'version fingerprint (module 15)' },
    { t: 'X-Request-Id: req_000042', color: '#7dd3fc', note: 'trace ID for debugging' },
    { t: '', note: 'BLANK LINE' },
    { t: '{"id":25,"title":"Kindred", …}', color: '#a5d6a7', note: 'BODY: a representation of the resource' },
  ],
});

D['02-url-anatomy'] = (() => {
  const parts = [
    ['http://', C.slate, 'scheme', 'protocol to use'],
    ['localhost', C.blue, 'host', 'which machine'],
    [':4000', C.teal, 'port', 'which program on it'],
    ['/api/v1/books', C.purple, 'path', 'which resource'],
    ['?genre=sci-fi&page=2', C.orange, 'query string', 'options: key=value&…'],
    ['#top', C.slate, 'fragment', 'browser-only, never sent'],
  ];
  let s = '';
  let cx = 40;
  const cw = 11.2;
  parts.forEach(([t, c, name, desc], i) => {
    const w = t.length * cw + 10;
    s += `<rect x="${cx}" y="84" width="${w}" height="44" rx="7" fill="${c}" opacity=".12"/><text x="${cx + 5}" y="112" font-family="${MONO}" font-size="18.5" fill="${c}" font-weight="700">${x(t)}</text>`;
    const ly = 175 + (i % 2) * 58;
    s += `<line x1="${cx + w / 2}" y1="130" x2="${cx + w / 2}" y2="${ly - 18}" stroke="${c}" stroke-width="1.6"/>`;
    s += text(cx + w / 2, ly - 4, name, { size: 14, bold: true, color: c }) + text(cx + w / 2, ly + 15, desc, { size: 12, color: C.muted });
    cx += w + 4;
  });
  return svg(cx + 40, 280, s, { title: 'Anatomy of a URL' });
})();

D['02-curl-vs-playground'] = (() => {
  let s = '';
  s += box(40, 70, 240, 80, 'curl (terminal)', { color: C.slate, sub: 'curl -i …', subMono: true });
  s += box(40, 170, 240, 80, 'API Playground', { color: C.blue, sub: 'course app, in the browser' });
  s += box(40, 270, 240, 80, 'Your code', { color: C.teal, sub: 'fetch(), modules 9-10', subMono: false });
  s += box(420, 150, 220, 120, 'Practice API', { color: C.purple, sub: 'localhost:4000', icon: '📚' });
  s += box(760, 150, 200, 120, 'Request log', { color: C.orange, sub: 'Live requests + grader', icon: '📡' });
  for (const y of [110, 210, 310]) s += arrow(284, y, 414, 210, { color: C.blue });
  s += arrow(644, 210, 754, 210, { color: C.orange, label: 'records', mono: false });
  return svg(1000, 380, s, { title: 'Three ways to send a request, one place they all land' });
})();

// ============================================================== Module 03: endpoints
D['03-endpoint-anatomy'] = (() => {
  let s = '';
  const y = 100;
  const seg = [
    ['GET', C.green, 'METHOD', 'what to do'],
    [' https://api.bookshelf.dev/api/v1', C.slate, 'BASE URL', 'where the API lives'],
    ['/books/', C.purple, 'PATH', 'which resource'],
    ['{id}', C.blue, 'PATH PARAMETER', 'identifies ONE item'],
    ['/reviews', C.purple, 'SUB-RESOURCE', 'nested collection'],
    ['?limit=5', C.orange, 'QUERY PARAMETER', 'refines the result'],
  ];
  let cx = 30;
  seg.forEach(([t, c, name, desc], i) => {
    const w = t.length * 10.9 + 8;
    s += `<rect x="${cx}" y="${y - 26}" width="${w}" height="42" rx="7" fill="${c}" opacity=".13"/><text x="${cx + 4}" y="${y + 2}" font-family="${MONO}" font-size="18" font-weight="700" fill="${c}" xml:space="preserve">${x(t)}</text>`;
    const ly = 175 + (i % 2) * 62;
    s += `<line x1="${cx + w / 2}" y1="${y + 18}" x2="${cx + w / 2}" y2="${ly - 18}" stroke="${c}" stroke-width="1.6"/>`;
    s += text(cx + w / 2, ly - 4, name, { size: 13, bold: true, color: c }) + text(cx + w / 2, ly + 15, desc, { size: 12, color: C.muted });
    cx += w + 2;
  });
  s += note(30, 300, cx - 30, 70, ['ENDPOINT = METHOD + PATH TEMPLATE   →   GET /books/{id}/reviews', 'plus its CONTRACT: parameters, request body, auth, and possible responses'], { size: 14, mono: false });
  return svg(cx + 30, 395, s, { title: 'Anatomy of an endpoint' });
})();

D['03-one-resource-many-endpoints'] = (() => {
  let s = '';
  s += box(370, 150, 230, 110, '/books/{id}', { color: C.purple, sub: 'ONE resource (a book)', mono: true });
  const eps = [
    ['GET', C.green, 'read it', 40, 60], ['PUT', C.orange, 'replace it', 40, 180], ['PATCH', C.pink, 'change part of it', 40, 300],
    ['DELETE', C.red, 'remove it', 730, 120], ['HEAD', C.slate, 'headers only', 730, 240],
  ];
  for (const [m, c, d, bx, by] of eps) {
    s += box(bx, by, 200, 64, `${m} /books/{id}`, { color: c, sub: d, mono: true, size: 14 });
    const fromX = bx < 370 ? bx + 204 : bx - 4;
    s += arrow(fromX, by + 32, bx < 370 ? 366 : 604, 205, { color: c });
  }
  s += note(250, 380, 470, 40, 'Same path, different methods = 5 different endpoints', { size: 14 });
  return svg(970, 440, s, { title: 'One resource, many endpoints' });
})();

D['03-routing'] = (() => {
  let s = '';
  s += box(30, 150, 200, 80, 'GET /books/3/reviews', { color: C.blue, mono: true, size: 13.5, sub: 'incoming request' });
  s += box(300, 130, 170, 120, 'Router', { color: C.teal, icon: '🔀', sub: 'match method + path' });
  const routes = [
    ['GET  /books', 'listBooks()', 60], ['POST /books', 'createBook()', 130], ['GET  /books/:id', 'getBook(id)', 200],
    ['GET  /books/:id/reviews', 'listReviews(id) ✔', 270], ['(no match)', '404 / 405', 340],
  ];
  for (const [r, h, y] of routes) {
    const hit = h.includes('✔');
    s += box(540, y - 26, 230, 52, r, { color: hit ? C.green : C.line, fill: hit ? C.greenSoft : '#fff', mono: true, size: 13, bold: hit });
    s += text(860, y, h, { size: 13.5, mono: true, color: hit ? C.green : C.muted, bold: hit });
    s += arrow(772, y, 790, y, { color: hit ? C.green : C.line, sw: 1.5 });
    s += arrow(474, 190, 536, y, { color: hit ? C.green : C.line, sw: hit ? 2.4 : 1.2 });
  }
  s += arrow(234, 190, 296, 190, { color: C.blue });
  return svg(990, 400, s, { title: 'Server side: an endpoint is a route mapped to a handler function' });
})();

D['03-path-vs-query'] = (() => {
  let s = '';
  s += box(40, 70, 430, 220, null, { color: C.blue });
  s += text(255, 100, 'PATH parameters  /books/{id}', { size: 16, bold: true, color: C.blue });
  s += text(70, 150, ['• IDENTIFY a specific resource', '• required: the URL is meaningless without it', '• hierarchical: /books/3/reviews/1', '• e.g. GET /users/42'], { size: 14, anchor: 'start', lh: 26 });
  s += box(510, 70, 430, 220, null, { color: C.orange });
  s += text(725, 100, 'QUERY parameters  ?key=value', { size: 16, bold: true, color: C.orange });
  s += text(540, 150, ['• REFINE / modify the result', '• usually optional, with defaults', '• filter, search, sort, page, fields', '• e.g. GET /users?role=admin&sort=-created'], { size: 14, anchor: 'start', lh: 26 });
  return svg(980, 320, s, { title: 'Path parameters vs query parameters' });
})();

D['03-reading-docs'] = (() => {
  let s = '';
  s += box(40, 60, 900, 360, null, { color: C.line, fill: '#fff' });
  s += `<rect x="70" y="86" width="80" height="30" rx="7" fill="${C.blue}"/>` + text(110, 101, 'POST', { size: 15, bold: true, color: '#fff', mono: true });
  s += text(170, 101, '/api/v1/books/{id}/reviews', { size: 17, bold: true, mono: true, anchor: 'start' });
  s += text(70, 140, 'Create a review for a book.   🔑 Requires: Bearer token', { size: 14, anchor: 'start', color: C.muted });
  const rows = [
    ['Path params', 'id (integer, required): the book id', C.purple],
    ['Headers', 'Authorization: Bearer <token>   Content-Type: application/json', C.teal],
    ['Body', '{ "rating": 1-5 (required), "comment": string ≤ 1000 }', C.orange],
    ['Responses', '201 Created + Location   401   404   422 validation errors', C.green],
    ['Example', 'curl -X POST …/books/3/reviews -H … -d \'{"rating":5}\'', C.slate],
  ];
  rows.forEach(([k, v, c], i) => {
    const y = 185 + i * 46;
    s += `<rect x="70" y="${y - 17}" width="130" height="34" rx="6" fill="${c}" opacity=".13"/>` + text(135, y, k, { size: 13.5, bold: true, color: c });
    s += text(220, y, v, { size: 13.5, anchor: 'start', mono: true });
  });
  return svg(980, 450, s, { title: 'How to read an endpoint\'s reference documentation' });
})();

// ============================================================== Module 04: CRUD
D['04-crud-mapping'] = (() => {
  const rows = [
    ['Create', 'POST', '/books', '201 + Location', C.blue, 'no', 'no'],
    ['Read (list)', 'GET', '/books', '200', C.green, 'yes', 'yes'],
    ['Read (one)', 'GET', '/books/{id}', '200 / 404', C.green, 'yes', 'yes'],
    ['Replace', 'PUT', '/books/{id}', '200 / 204', C.orange, 'no', 'yes'],
    ['Update part', 'PATCH', '/books/{id}', '200 / 204', C.pink, 'no', 'usually'],
    ['Delete', 'DELETE', '/books/{id}', '204 / 404', C.red, 'no', 'yes'],
  ];
  let s = '';
  const head = ['Operation', 'Method', 'Endpoint', 'Success', 'Safe?', 'Idempotent?'];
  const cols = [40, 210, 340, 520, 690, 800];
  head.forEach((h, i) => { s += text(cols[i], 72, h, { size: 13, bold: true, color: C.muted, anchor: 'start' }); });
  rows.forEach(([op, m, ep, st, c, safe, idem], i) => {
    const y = 110 + i * 50;
    s += `<rect x="28" y="${y - 22}" width="924" height="44" rx="8" fill="${i % 2 ? '#fff' : C.slateSoft}"/>`;
    s += text(cols[0], y, op, { size: 15, bold: true, anchor: 'start' });
    s += `<rect x="${cols[1]}" y="${y - 14}" width="86" height="28" rx="6" fill="${c}"/>` + text(cols[1] + 43, y, m, { size: 13.5, bold: true, color: '#fff', mono: true });
    s += text(cols[2], y, ep, { size: 14.5, anchor: 'start', mono: true });
    s += text(cols[3], y, st, { size: 14, anchor: 'start', mono: true });
    s += text(cols[4] + 20, y, safe === 'yes' ? '✔' : '✘', { size: 16, color: safe === 'yes' ? C.green : C.red });
    s += text(cols[5] + 40, y, idem === 'yes' ? '✔' : idem === 'no' ? '✘' : '~', { size: 16, color: idem === 'yes' ? C.green : idem === 'no' ? C.red : C.orange });
  });
  return svg(980, 420, s, { title: 'CRUD mapped onto HTTP methods' });
})();

D['04-idempotency'] = (() => {
  let s = '';
  const row = (y, label, steps, color) => {
    s += text(40, y, label, { size: 15, bold: true, anchor: 'start', color });
    steps.forEach((st, i) => {
      const bx = 250 + i * 240;
      s += box(bx, y - 32, 200, 64, st[0], { color: st[1] || color, sub: st[2], mono: true, size: 13.5 });
      if (i) s += arrow(bx - 36, y, bx - 4, y, { color: C.slate });
    });
  };
  row(110, 'POST ×3', [['3 books', C.slate, 'before'], ['4 books', C.blue, 'after 1st POST'], ['6 books!', C.red, 'after 3 POSTs']], C.blue);
  row(230, 'PUT ×3', [['year: 1965', C.slate, 'before'], ['year: 1966', C.orange, 'after 1st PUT'], ['year: 1966', C.green, 'after 3 PUTs']], C.orange);
  row(350, 'DELETE ×3', [['book 5 exists', C.slate, 'before'], ['gone (204)', C.red, '1st DELETE'], ['gone (404)', C.green, '2nd, 3rd DELETE']], C.red);
  s += note(250, 410, 680, 44, 'Idempotent = repeating the request leaves the server in the SAME state as doing it once', { size: 13.5 });
  return svg(980, 480, s, { title: 'Idempotency: what happens when a request is repeated?' });
})();

D['04-nested-resources'] = (() => {
  let s = '';
  s += box(380, 60, 220, 56, '/books', { color: C.purple, mono: true, sub: 'collection' });
  s += box(380, 170, 220, 56, '/books/3', { color: C.purple, mono: true, sub: 'one book' });
  s += box(380, 280, 220, 56, '/books/3/reviews', { color: C.teal, mono: true, sub: 'its reviews (collection)' });
  s += box(380, 390, 220, 56, '/books/3/reviews/1', { color: C.teal, mono: true, sub: 'one review' });
  s += arrow(490, 120, 490, 166, { color: C.slate }) + arrow(490, 230, 490, 276, { color: C.slate }) + arrow(490, 340, 490, 386, { color: C.slate });
  s += text(660, 88, 'GET list · POST create', { size: 13, anchor: 'start', mono: true, color: C.muted });
  s += text(660, 198, 'GET · PUT · PATCH · DELETE', { size: 13, anchor: 'start', mono: true, color: C.muted });
  s += text(660, 308, 'GET list · POST create', { size: 13, anchor: 'start', mono: true, color: C.muted });
  s += text(660, 418, 'GET', { size: 13, anchor: 'start', mono: true, color: C.muted });
  s += note(40, 220, 290, 80, ['Rule of thumb: nest ONE level', 'when the child cannot exist', 'without its parent.'], { size: 13 });
  return svg(980, 480, s, { title: 'Collections, items and nested resources' });
})();

// ============================================================== Module 05: status codes
D['05-status-families'] = (() => {
  const fam = [
    ['1xx', 'Informational', 'hold on…', C.slate, '100 Continue, 101 Switching Protocols'],
    ['2xx', 'Success', 'here you go', C.green, '200 OK · 201 Created · 202 Accepted · 204 No Content'],
    ['3xx', 'Redirection', 'look elsewhere', C.teal, '301 Moved · 304 Not Modified · 307/308 Redirect'],
    ['4xx', 'Client error', 'YOU messed up', C.orange, '400 · 401 · 403 · 404 · 405 · 409 · 415 · 422 · 429'],
    ['5xx', 'Server error', 'WE messed up', C.red, '500 · 502 Bad Gateway · 503 Unavailable · 504 Timeout'],
  ];
  let s = '';
  fam.forEach(([code, name, tag, c, ex], i) => {
    const y = 70 + i * 76;
    s += `<rect x="40" y="${y}" width="900" height="62" rx="12" fill="${c}" opacity=".1"/><rect x="40" y="${y}" width="10" height="62" rx="4" fill="${c}"/>`;
    s += text(110, y + 31, code, { size: 26, bold: true, color: c });
    s += text(180, y + 22, name, { size: 16, bold: true, anchor: 'start' }) + text(180, y + 44, `"${tag}"`, { size: 13, italic: true, color: C.muted, anchor: 'start' });
    s += text(400, y + 31, ex, { size: 13.5, mono: true, anchor: 'start' });
  });
  return svg(980, 470, s, { title: 'The five families of HTTP status codes' });
})();

D['05-which-4xx'] = (() => {
  let s = '';
  const q = (bx, by, t) => box(bx, by, 250, 54, t, { color: C.blue, size: 13.5, fill: '#fff' });
  const a = (bx, by, t, sub) => box(bx, by, 170, 54, t, { color: C.orange, mono: true, size: 14, sub });
  s += q(40, 60, 'Can the request be parsed?') + a(340, 60, '400', 'Bad Request');
  s += q(40, 140, 'Do we know who you are?') + a(340, 140, '401', 'Unauthorized');
  s += q(40, 220, 'Are you allowed to?') + a(340, 220, '403', 'Forbidden');
  s += q(40, 300, 'Does the resource exist?') + a(340, 300, '404', 'Not Found');
  s += q(560, 60, 'Method supported here?') + a(850, 60, '405', 'Not Allowed');
  s += q(560, 140, 'Body format supported?') + a(850, 140, '415', 'Unsupported Media');
  s += q(560, 220, 'Field values valid?') + a(850, 220, '422', 'Unprocessable');
  s += q(560, 300, 'Conflicts with current state?') + a(850, 300, '409', 'Conflict');
  for (const y of [87, 167, 247, 327]) {
    s += arrow(292, y, 336, y, { color: C.orange, label: 'no', mono: false, dy: -12, size: 11 });
    s += arrow(812, y, 846, y, { color: C.orange, label: 'no', mono: false, dy: -12, size: 11 });
  }
  for (const y of [114, 194, 274]) { s += arrow(165, y, 165, y + 24, { color: C.green }); s += arrow(685, y, 685, y + 24, { color: C.green }); }
  s += p('M165 354 V385 H535 V44 H685', { color: C.green, arrow: false }) + arrow(685, 44, 685, 56, { color: C.green });
  s += box(380, 400, 220, 54, '✔ 2xx success', { color: C.green, size: 15 });
  s += arrow(685, 354, 604, 420, { color: C.green, label: 'yes to all', mono: false, size: 11 });
  return svg(1050, 480, s, { title: 'Which 4xx status code? Ask these questions in order' });
})();

D['05-problem-details'] = annotated({
  title: 'RFC 9457 Problem Details: a standard error body',
  lines: [
    { t: 'HTTP/1.1 422 Unprocessable Content', color: '#fcd34d', note: 'the status code still does the heavy lifting' },
    { t: 'Content-Type: application/problem+json', color: '#7dd3fc', note: 'tells clients "this is a problem document"' },
    { t: '' },
    { t: '{', color: '#e2e8f0' },
    { t: '  "type": "about:blank",', color: '#a5d6a7', note: 'URI identifying the problem type' },
    { t: '  "title": "Unprocessable Content",', color: '#a5d6a7', note: 'short, human-readable summary' },
    { t: '  "status": 422,', color: '#f8bd7a', note: 'repeats the HTTP status' },
    { t: '  "detail": "Some fields failed validation.",', color: '#a5d6a7', note: 'explanation of THIS occurrence' },
    { t: '  "instance": "/api/v1/books",', color: '#a5d6a7', note: 'where it happened' },
    { t: '  "errors": [{"field":"year", …}]', color: '#c4b5fd', note: 'extension members are allowed' },
    { t: '}', color: '#e2e8f0' },
  ],
});

// ============================================================== Module 06: headers
D['06-content-negotiation'] = sequence({
  title: 'Content negotiation: same resource, different representations',
  actors: [{ name: 'Client', color: C.blue }, { name: 'Server', color: C.purple }],
  colGap: 440,
  steps: [
    { from: 0, to: 1, label: ['GET /api/v1/books', 'Accept: text/csv'] },
    { from: 1, to: 0, dashed: true, label: ['200 OK   Content-Type: text/csv', 'id,title,author,…'] },
    { from: 0, to: 1, label: ['GET /api/v1/books', 'Accept: application/json'] },
    { from: 1, to: 0, dashed: true, label: ['200 OK   Content-Type: application/json', '{"data":[…]}'] },
    { from: 0, to: 1, label: ['GET /api/v1/books', 'Accept: application/xml'] },
    { from: 1, to: 0, dashed: true, color: C.orange, label: ['406 Not Acceptable'] },
  ],
});

D['06-cors'] = sequence({
  title: 'CORS: the browser asks permission before a cross-origin call',
  actors: [{ name: 'Web page', sub: 'localhost:3000', color: C.blue }, { name: 'Browser', sub: 'enforces the rules', color: C.slate }, { name: 'API', sub: 'localhost:4000', color: C.purple }],
  colGap: 300,
  steps: [
    { from: 0, to: 1, label: ['fetch(PATCH …/books/3,', '  Authorization: Bearer …)'] },
    { from: 1, to: 2, color: C.orange, label: ['OPTIONS /api/v1/books/3  (preflight)', 'Origin: http://localhost:3000', 'Access-Control-Request-Method: PATCH'] },
    { from: 2, to: 1, dashed: true, label: ['204  Access-Control-Allow-Origin: *', 'Access-Control-Allow-Methods: …PATCH…'] },
    { from: 1, to: 2, label: ['PATCH /api/v1/books/3  (the real request)'] },
    { from: 2, to: 1, dashed: true, label: ['200 OK + Access-Control-Allow-Origin'] },
    { from: 1, to: 0, dashed: true, label: ['response handed to your JavaScript'] },
    { note: 'curl, Postman and servers never do this. CORS is purely a BROWSER safety feature.', over: [0, 2] },
  ],
});

// ============================================================== Module 07: querying
D['07-query-pipeline'] = (() => {
  let s = '';
  const st = [['All books', '24', C.slate], ['Filter', 'genre=sci-fi → 8', C.blue], ['Sort', 'sort=-year', C.purple], ['Paginate', 'page=2&limit=3', C.orange], ['Response', 'items 4-6 + meta + links', C.green]];
  st.forEach(([t, d, c], i) => {
    const bx = 30 + i * 192;
    s += box(bx, 90, 165, 90, t, { color: c, sub: d, subMono: true });
    if (i) s += arrow(bx - 26, 135, bx - 4, 135, { color: C.slate });
  });
  s += note(30, 220, 930, 44, 'Order matters: filter first, then sort, then slice the page. total = count AFTER filtering', { size: 14 });
  return svg(990, 290, s, { title: 'How a server answers GET /books?genre=sci-fi&sort=-year&page=2&limit=3' });
})();

D['07-pagination'] = (() => {
  let s = '';
  for (let i = 0; i < 24; i++) {
    const page = Math.floor(i / 5);
    const colors = [C.blue, C.purple, C.teal, C.orange, C.pink];
    const bx = 40 + i * 38;
    s += `<rect x="${bx}" y="90" width="32" height="44" rx="6" fill="${colors[page]}" opacity="${page === 1 ? 1 : 0.25}"/>` + text(bx + 16, 112, String(i + 1), { size: 12, color: page === 1 ? '#fff' : C.ink, bold: true });
  }
  for (let pg = 0; pg < 5; pg++) s += text(40 + pg * 190 + 92, 160, `page ${pg + 1}`, { size: 13, color: pg === 1 ? C.purple : C.muted, bold: pg === 1 });
  s += labelChip(490, 220, ['GET /books?page=2&limit=5', '→ data: items 6-10', '→ meta: {page:2, limit:5, total:24, totalPages:5}', '→ links: {prev:…page=1, next:…page=3}'], { mono: true, size: 13.5, color: C.purple });
  return svg(990, 290, s, { title: 'Offset pagination: page=2&limit=5' });
})();

// ============================================================== Module 08: auth
D['08-token-flow'] = sequence({
  title: 'Bearer token authentication',
  actors: [{ name: 'Client', color: C.blue }, { name: 'Bookshelf API', color: C.purple }],
  colGap: 460,
  steps: [
    { from: 0, to: 1, label: ['POST /api/v1/auth/token', '{"username":"editor","password":"editor123"}'] },
    { from: 1, to: 1, label: ['check password', 'create token, remember role'], color: C.purple },
    { from: 1, to: 0, dashed: true, label: ['200 {"access_token":"tok_9f2c…",', '     "token_type":"Bearer","expires_in":3600}'] },
    { note: 'From now on, send the token with EVERY request (stateless!)', over: [0, 1] },
    { from: 0, to: 1, label: ['POST /api/v1/books', 'Authorization: Bearer tok_9f2c…'] },
    { from: 1, to: 0, dashed: true, label: ['201 Created'] },
    { from: 0, to: 1, color: C.red, label: ['DELETE /api/v1/books/3', 'Authorization: Bearer tok_9f2c…'] },
    { from: 1, to: 0, dashed: true, color: C.orange, label: ['403 Forbidden (editor lacks books:delete)'] },
  ],
});

D['08-authn-authz'] = (() => {
  let s = '';
  s += box(30, 120, 160, 90, 'Request', { color: C.blue, icon: '📨' });
  s += box(260, 100, 230, 130, 'Authentication', { color: C.teal, sub: '"Who are you?"', icon: '🪪' });
  s += box(570, 100, 230, 130, 'Authorization', { color: C.purple, sub: '"May you do THIS?"', icon: '🛂' });
  s += box(860, 125, 110, 80, 'Handler', { color: C.green, icon: '✅' });
  s += arrow(194, 165, 256, 165, { color: C.blue }) + arrow(494, 165, 566, 165, { color: C.teal, label: 'identity', mono: false }) + arrow(804, 165, 856, 165, { color: C.purple });
  s += arrow(375, 234, 375, 290, { color: C.orange }) + box(300, 294, 150, 54, '401', { color: C.orange, mono: true, sub: 'Unauthorized' });
  s += arrow(685, 234, 685, 290, { color: C.orange }) + box(610, 294, 150, 54, '403', { color: C.orange, mono: true, sub: 'Forbidden' });
  return svg(1000, 370, s, { title: 'Authentication then authorization' });
})();

D['08-jwt'] = (() => {
  let s = '';
  const parts = [['eyJhbGciOiJIUzI1NiJ9', C.red, 'HEADER', '{"alg":"HS256","typ":"JWT"}'], ['eyJzdWIiOiI0MiIsInJvbGUiOiJlZGl0b3IiLCJleHAiOjE3…', C.purple, 'PAYLOAD (claims)', '{"sub":"42","role":"editor","exp":17…}'], ['SflKxwRJSMeKKF2QT4fwpM', C.teal, 'SIGNATURE', 'HMAC(header.payload, secret)']];
  let cx = 40;
  parts.forEach(([t, c, n, d], i) => {
    const w = t.length * 9.3;
    s += `<text x="${cx}" y="100" font-family="${MONO}" font-size="15.5" fill="${c}" font-weight="700">${x(t)}</text>`;
    if (i < 2) s += `<text x="${cx + w + 2}" y="100" font-family="${MONO}" font-size="18" fill="${C.ink}" font-weight="700">.</text>`;
    s += box(cx, 140, Math.max(w, 250), 80, n, { color: c, sub: d, subMono: true, size: 14 });
    cx += Math.max(w, 250) + 24;
  });
  s += note(40, 250, cx - 64, 46, 'Base64url-encoded, NOT encrypted: anyone can read the claims. Only the secret holder can create a valid signature.', { size: 13.5 });
  return svg(cx + 20, 320, s, { title: 'A JSON Web Token (JWT) has three parts' });
})();

D['08-oauth'] = sequence({
  title: 'OAuth 2.0 authorization code flow (simplified): "Sign in with…"',
  actors: [{ name: 'User + browser', color: C.blue }, { name: 'Your app', sub: '(client)', color: C.teal }, { name: 'Auth server', sub: 'e.g. Google', color: C.orange }, { name: 'API', sub: '(resource server)', color: C.purple }],
  colGap: 230,
  steps: [
    { from: 0, to: 1, label: ['clicks "Sign in"'], mono: false },
    { from: 1, to: 0, dashed: true, label: ['redirect to auth server'], mono: false },
    { from: 0, to: 2, label: ['logs in + consents', '"allow read access?"'], mono: false },
    { from: 2, to: 0, dashed: true, label: ['redirect back with ?code=xyz'] },
    { from: 0, to: 1, label: ['GET /callback?code=xyz'] },
    { from: 1, to: 2, label: ['POST /token  code + PKCE verifier'] },
    { from: 2, to: 1, dashed: true, label: ['access_token (+ refresh_token)'] },
    { from: 1, to: 3, label: ['GET /me  Authorization: Bearer …'] },
    { from: 3, to: 1, dashed: true, label: ['200 user data'] },
  ],
});

// ============================================================== Module 09: client code
D['09-client-layers'] = (() => {
  let s = '';
  const layers = [
    ['Your application code', 'const books = await client.listAllBooks({ genre: "sci-fi" })', C.blue],
    ['API client library (you write it!)', 'base URL · auth header · JSON · errors → ApiError · pagination · retries', C.teal],
    ['HTTP layer: fetch()', 'method · URL · headers · body → Response', C.purple],
    ['Network', 'TCP/TLS → the API server', C.slate],
  ];
  layers.forEach(([t, d, c], i) => {
    const y = 60 + i * 86;
    s += box(120 + i * 18, y, 740 - i * 36, 70, t, { color: c, sub: d, subMono: true });
  });
  return svg(980, 420, s, { title: 'Layers of an API client' });
})();

D['09-retry-backoff'] = (() => {
  let s = '';
  s += `<line x1="60" y1="170" x2="940" y2="170" stroke="${C.line}" stroke-width="3"/>`;
  const ev = [[80, '503', C.red, 'try 1'], [210, '503', C.red, 'try 2'], [470, '200', C.green, 'try 3']];
  for (const [ex, code, c, l] of ev) {
    s += `<circle cx="${ex}" cy="170" r="22" fill="${c}"/>` + text(ex, 170, code, { size: 13, bold: true, color: '#fff' }) + text(ex, 214, l, { size: 13, color: C.muted });
  }
  s += labelChip(145, 120, 'wait 1s', { color: C.orange }) + labelChip(340, 120, 'wait 2s + jitter', { color: C.orange });
  s += p('M102 150 Q145 90 188 150', { color: C.orange }) + p('M232 150 Q340 60 448 150', { color: C.orange });
  s += note(560, 110, 390, 110, ['Retry: 429, 503, 504, network errors', 'Respect Retry-After if present', 'Back off exponentially: 1s, 2s, 4s…', 'Give up after N tries · never retry 400/422'], { anchor: 'start', size: 13.5 });
  return svg(980, 260, s, { title: 'Retries with exponential backoff' });
})();

// ============================================================== Module 10: integration
D['10-bff'] = (() => {
  let s = '';
  s += box(30, 110, 210, 170, 'Browser', { color: C.blue, icon: '🌐', sub: 'Book Finder UI (HTML+JS)' });
  s += box(370, 90, 250, 210, 'Your backend (BFF)', { color: C.teal, icon: '🧩', sub: 'localhost:5100' });
  s += text(495, 250, ['holds the secret token', 'combines + maps + caches'], { size: 12.5, color: C.teal });
  s += box(750, 110, 210, 170, 'Bookshelf API', { color: C.purple, icon: '📚', sub: 'localhost:4000' });
  s += arrow(244, 160, 366, 160, { color: C.blue, label: 'GET /app/books?search=', size: 11.5 });
  s += arrow(366, 230, 244, 230, { color: C.green, label: 'small view model', mono: false, dy: 16 });
  s += arrow(624, 150, 746, 150, { color: C.teal, label: ['GET /books', 'GET /reviews'], size: 11.5 });
  s += arrow(746, 240, 624, 240, { color: C.green, label: 'full JSON', mono: false, dy: 16 });
  s += note(30, 320, 930, 56, ['🔐 The token never reaches the browser: view-source cannot leak it.', '🚫 No CORS issues: the browser only talks to its own origin.'], { size: 14, anchor: 'start' });
  return svg(990, 400, s, { title: 'Backend-for-Frontend (BFF): how real apps use third-party endpoints' });
})();

D['10-parallel-calls'] = (() => {
  let s = '';
  s += text(40, 80, 'Sequential', { size: 15, bold: true, anchor: 'start' });
  s += `<rect x="200" y="62" width="300" height="34" rx="6" fill="${C.blue}"/>` + text(350, 79, 'GET /books/3 (300ms)', { size: 13, color: '#fff', mono: true });
  s += `<rect x="500" y="62" width="250" height="34" rx="6" fill="${C.teal}"/>` + text(625, 79, 'GET /books/3/reviews (250ms)', { size: 12.5, color: '#fff', mono: true });
  s += text(800, 79, '= 550ms', { size: 15, bold: true, color: C.red, anchor: 'start' });
  s += text(40, 160, 'Promise.all', { size: 15, bold: true, anchor: 'start' });
  s += `<rect x="200" y="125" width="300" height="34" rx="6" fill="${C.blue}"/>` + text(350, 142, 'GET /books/3 (300ms)', { size: 13, color: '#fff', mono: true });
  s += `<rect x="200" y="165" width="250" height="34" rx="6" fill="${C.teal}"/>` + text(325, 182, 'GET /books/3/reviews', { size: 12.5, color: '#fff', mono: true });
  s += text(800, 162, '= 300ms', { size: 15, bold: true, color: C.green, anchor: 'start' });
  s += labelChip(490, 240, 'const [book, reviews] = await Promise.all([getBook(3), getReviews(3)]);', { mono: true, size: 13 });
  return svg(980, 280, s, { title: 'Independent endpoint calls should run in parallel' });
})();

D['10-integration-architectures'] = (() => {
  let s = '';
  const cards = [
    ['Frontend → public API', 'Browser calls API directly', ['✔ simple', '✘ keys exposed, CORS', 'OK for public, keyless APIs'], C.blue],
    ['Backend-for-frontend', 'Browser → your server → API', ['✔ secrets safe, shaping', '✔ caching, rate control', 'The default for real apps'], C.teal],
    ['Background job', 'Scheduler → script → API', ['✔ sync, imports, reports', '✔ retries, no user waiting', 'e.g. nightly CRM sync'], C.purple],
    ['Webhook consumer', 'API → your endpoint', ['✔ real-time, no polling', '✘ must verify signatures', 'Module 18'], C.orange],
  ];
  cards.forEach(([t, sub, pts, c], i) => {
    const bx = 30 + i * 240;
    s += box(bx, 60, 222, 210, null, { color: c });
    s += text(bx + 111, 88, t, { size: 15, bold: true, color: c });
    s += text(bx + 111, 112, sub, { size: 12.5, color: C.muted });
    s += text(bx + 18, 175, pts, { size: 13, anchor: 'start', lh: 26 });
  });
  return svg(1000, 290, s, { title: 'Where endpoint calls live in real applications' });
})();

// ============================================================== Module 11: build
D['11-server-pipeline'] = (() => {
  let s = '';
  const st = [['HTTP request', C.blue], ['Parse URL + body', C.slate], ['Route', C.teal], ['Authenticate', C.purple], ['Validate', C.orange], ['Handler', C.green], ['Store', C.pink], ['Response', C.blue]];
  st.forEach(([t, c], i) => {
    const bx = 24 + i * 122;
    s += box(bx, 90, 108, 70, t.split(' + ').length > 1 ? ['Parse URL', '+ body'] : t, { color: c, size: 13 });
    if (i) s += arrow(bx - 13, 125, bx - 3, 125, { color: C.slate });
  });
  const errs = [[2, '404/405'], [3, '401/403'], [4, '400/422'], [1, '400/415']];
  for (const [i, e] of errs) s += arrow(24 + i * 122 + 54, 164, 24 + i * 122 + 54, 214, { color: C.red }) + labelChip(24 + i * 122 + 54, 230, e, { color: C.red, mono: true });
  s += note(24, 270, 960, 40, 'Fail fast: every stage can stop the request early with the right 4xx, plus a problem+json body', { size: 13.5 });
  return svg(1010, 330, s, { title: 'Inside your API server: the life of a request' });
})();

D['11-tasks-api-map'] = (() => {
  let s = '';
  const eps = [['GET', '/health', 'liveness check', 'L1'], ['GET', '/tasks', 'list (filter, sort, page)', 'L1·L4'], ['POST', '/tasks', 'create → 201 + Location', 'L2'], ['GET', '/tasks/{id}', 'read one → 200 / 404', 'L2'], ['PUT', '/tasks/{id}', 'replace', 'L3'], ['PATCH', '/tasks/{id}', 'partial update', 'L3'], ['DELETE', '/tasks/{id}', '→ 204', 'L3']];
  const col = { GET: C.green, POST: C.blue, PUT: C.orange, PATCH: C.pink, DELETE: C.red };
  eps.forEach(([m, pth, d, l], i) => {
    const y = 80 + i * 50;
    s += `<rect x="60" y="${y - 15}" width="86" height="30" rx="6" fill="${col[m]}"/>` + text(103, y, m, { size: 13.5, bold: true, color: '#fff', mono: true });
    s += text(170, y, pth, { size: 15, mono: true, anchor: 'start', bold: true }) + text(400, y, d, { size: 14, anchor: 'start' });
    s += labelChip(820, y, `level ${l}`, { color: C.purple, mono: false });
  });
  s += note(60, 440, 860, 40, 'Levels 5-7 add authentication, ETags + idempotency, and a /v2 version on top of the same endpoints.', { size: 13.5 });
  return svg(980, 500, s, { title: 'The Tasks API you will build, level by level' });
})();

// ============================================================== Module 12: validation
D['12-validation'] = (() => {
  let s = '';
  s += box(30, 110, 200, 120, 'Incoming body', { color: C.blue, sub: '{"title":"", "done":"yes", "role":"admin"}', subMono: true, subSize: 10.5 });
  const checks = [['Is it JSON?', '400'], ['Object, not array?', '400'], ['Unknown fields?', '422'], ['Types & ranges ok?', '422']];
  checks.forEach(([c, code], i) => {
    const bx = 280 + i * 150;
    s += box(bx, 120, 130, 100, c, { color: C.orange, size: 13 });
    s += arrow(bx - 18, 170, bx - 4, 170, { color: C.slate });
    s += arrow(bx + 65, 224, bx + 65, 262, { color: C.red }) + labelChip(bx + 65, 278, code, { color: C.red, mono: true });
  });
  s += arrow(882, 170, 900, 170, { color: C.green }) + box(904, 130, 80, 80, '✔', { color: C.green, size: 24 });
  s += note(280, 310, 580, 60, ['Collect ALL field errors, return them together:', 'errors: [{field:"title",…},{field:"done",…},{field:"role",…}]'], { size: 13, mono: false });
  return svg(1010, 390, s, { title: 'Validation: never trust the client' });
})();

// ============================================================== Module 13: security
D['13-owasp'] = (() => {
  const items = ['API1 Broken Object Level Authorization', 'API2 Broken Authentication', 'API3 Broken Object Property Level Auth', 'API4 Unrestricted Resource Consumption', 'API5 Broken Function Level Authorization', 'API6 Unrestricted Access to Business Flows', 'API7 Server Side Request Forgery', 'API8 Security Misconfiguration', 'API9 Improper Inventory Management', 'API10 Unsafe Consumption of APIs'];
  let s = '';
  items.forEach((t, i) => {
    const bx = 30 + (i % 2) * 470;
    const by = 60 + Math.floor(i / 2) * 64;
    const [code, ...rest] = t.split(' ');
    s += box(bx, by, 450, 52, null, { color: i < 3 ? C.red : C.orange });
    s += text(bx + 48, by + 26, code, { size: 15, bold: true, color: i < 3 ? C.red : C.orange });
    s += text(bx + 92, by + 26, rest.join(' '), { size: 14, anchor: 'start' });
  });
  return svg(960, 390, s, { title: 'OWASP API Security Top 10 (2023)' });
})();

D['13-bola'] = sequence({
  title: 'BOLA (API1): the most common API vulnerability',
  actors: [{ name: 'Mallory', sub: 'user 7', color: C.red }, { name: 'Vulnerable API', color: C.purple }],
  colGap: 440,
  steps: [
    { from: 0, to: 1, label: ['GET /orders/1001   (her own order)', 'Authorization: Bearer <mallory>'] },
    { from: 1, to: 0, dashed: true, label: ['200 OK ✔'] },
    { from: 0, to: 1, color: C.red, label: ['GET /orders/1002   (someone else\'s!)', 'Authorization: Bearer <mallory>'] },
    { from: 1, to: 0, dashed: true, color: C.red, label: ['200 OK 😱  (should be 404 or 403)'] },
    { note: ['Fix: on EVERY request, check that the object belongs to the caller:', 'if (order.ownerId !== user.id) → 404'], over: [0, 1] },
  ],
});

// ============================================================== Module 14: testing
D['14-test-pyramid'] = (() => {
  let s = '';
  s += `<polygon points="490,60 700,380 280,380" fill="${C.slateSoft}" stroke="${C.line}" stroke-width="2"/>`;
  s += `<polygon points="490,60 560,167 420,167" fill="${C.red}" opacity=".85"/>` + text(490, 140, 'E2E', { size: 14, bold: true, color: '#fff' });
  s += `<polygon points="420,167 560,167 630,274 350,274" fill="${C.purple}" opacity=".85"/>` + text(490, 225, 'Integration / API', { size: 15, bold: true, color: '#fff' });
  s += `<polygon points="350,274 630,274 700,380 280,380" fill="${C.green}" opacity=".85"/>` + text(490, 330, 'Unit', { size: 16, bold: true, color: '#fff' });
  s += text(730, 120, ['few, slow, brittle', 'whole system + UI'], { size: 13, anchor: 'start', color: C.muted });
  s += text(730, 225, ['start server in-memory,', 'make REAL HTTP calls ← this course'], { size: 13, anchor: 'start', color: C.purple });
  s += text(730, 330, ['many, fast', 'pure functions (validators…)'], { size: 13, anchor: 'start', color: C.muted });
  s += text(80, 225, ['+ contract tests', '(OpenAPI / consumer pacts)'], { size: 13, anchor: 'start', color: C.teal });
  return svg(980, 410, s, { title: 'The testing pyramid for APIs' });
})();

D['14-mutation'] = (() => {
  let s = '';
  s += box(30, 150, 180, 80, 'Your tests', { color: C.blue, icon: '🧪' });
  s += box(330, 50, 260, 60, 'Correct Notes API', { color: C.green });
  const bugs = ['bug: 200 instead of 201', 'bug: no Location header', 'bug: DELETE does nothing', '… 4 more bugs'];
  bugs.forEach((b, i) => { s += box(330, 130 + i * 62, 260, 50, b, { color: C.red, size: 13, mono: true }); });
  s += arrow(214, 190, 326, 80, { color: C.blue });
  for (let i = 0; i < 4; i++) s += arrow(214, 190, 326, 155 + i * 62, { color: C.blue, sw: 1.5 });
  s += text(640, 80, 'must PASS ✔', { size: 15, bold: true, color: C.green, anchor: 'start' });
  s += text(640, 230, ['each must make', 'at least one test FAIL ✘', '(the bug is "killed")'], { size: 15, bold: true, color: C.red, anchor: 'start' });
  return svg(940, 400, s, { title: 'Module 14 is graded by mutation testing' });
})();

// ============================================================== Module 15: caching & concurrency
D['15-etag-caching'] = sequence({
  title: 'Conditional GET with ETag: "send it only if it changed"',
  actors: [{ name: 'Client + cache', color: C.blue }, { name: 'API', color: C.purple }],
  colGap: 440,
  steps: [
    { from: 0, to: 1, label: ['GET /api/v1/books/3'] },
    { from: 1, to: 0, dashed: true, label: ['200 OK   ETag: "a41f09c2"', '{ …full body… }'] },
    { from: 0, to: 0, label: ['stores body + ETag'], color: C.blue },
    { from: 0, to: 1, label: ['GET /api/v1/books/3', 'If-None-Match: "a41f09c2"'] },
    { from: 1, to: 0, dashed: true, color: C.teal, label: ['304 Not Modified   (empty body, saves bandwidth)'] },
    { note: 'If the book had changed, the server would send 200 with the new body and a new ETag.', over: [0, 1] },
  ],
});

D['15-lost-update'] = sequence({
  title: 'The lost update problem and how If-Match prevents it',
  actors: [{ name: 'Alice', color: C.blue }, { name: 'API', sub: 'book 3', color: C.purple }, { name: 'Bob', color: C.teal }],
  colGap: 330,
  steps: [
    { from: 0, to: 1, label: ['GET /books/3'] },
    { from: 1, to: 0, dashed: true, label: ['ETag "v1"'] },
    { from: 2, to: 1, label: ['GET /books/3'] },
    { from: 1, to: 2, dashed: true, label: ['ETag "v1"'] },
    { from: 2, to: 1, label: ['PATCH {"available":false}', 'If-Match: "v1"'], color: C.teal },
    { from: 1, to: 2, dashed: true, label: ['200 OK  ETag "v2"'] },
    { from: 0, to: 1, label: ['PUT {…old data…}', 'If-Match: "v1"'], color: C.blue },
    { from: 1, to: 0, dashed: true, color: C.red, label: ['412 Precondition Failed'] },
    { note: 'Without If-Match, Alice would silently overwrite Bob\'s change. With it: re-GET, merge, retry.', over: [0, 2] },
  ],
});

D['15-idempotency-key'] = sequence({
  title: 'Idempotency-Key: safe retries for POST',
  actors: [{ name: 'Client', color: C.blue }, { name: 'API', color: C.purple }, { name: 'Key store', color: C.orange }],
  colGap: 330,
  steps: [
    { from: 0, to: 1, label: ['POST /books  Idempotency-Key: 7c1e…'] },
    { from: 1, to: 2, label: ['seen 7c1e? no → create, save response'] },
    { from: 1, to: 0, dashed: true, color: C.red, label: ['201 Created … ⚡ connection drops!'] },
    { from: 0, to: 1, label: ['retry: POST /books  Idempotency-Key: 7c1e…'] },
    { from: 1, to: 2, label: ['seen 7c1e? YES → replay'] },
    { from: 1, to: 0, dashed: true, label: ['201 (same body)  Idempotent-Replayed: true'] },
    { note: 'Exactly one book was created even though the client sent POST twice.', over: [0, 2] },
  ],
});

D['15-cache-control'] = (() => {
  const rows = [['Cache-Control: no-store', 'never store: secrets, tokens'], ['Cache-Control: no-cache', 'store, but revalidate every time (ETag)'], ['Cache-Control: max-age=60', 'fresh for 60s, no request needed'], ['Cache-Control: private', 'only the user\'s browser may cache'], ['Cache-Control: public, max-age=86400', 'shared caches / CDNs may cache for 1 day'], ['Vary: Accept, Authorization', 'cache separately per these request headers']];
  let s = '';
  rows.forEach(([h, d], i) => {
    const y = 80 + i * 52;
    s += `<rect x="30" y="${y - 20}" width="920" height="42" rx="8" fill="${i % 2 ? '#fff' : C.slateSoft}"/>`;
    s += text(50, y, h, { size: 14.5, mono: true, anchor: 'start', bold: true, color: C.purple }) + text(470, y, d, { size: 14, anchor: 'start' });
  });
  return svg(980, 400, s, { title: 'HTTP caching headers cheat sheet' });
})();

// ============================================================== Module 16: design
D['16-design-first'] = (() => {
  let s = '';
  s += box(370, 150, 240, 110, 'openapi.json', { color: C.green, icon: '📜', sub: 'the single source of truth', mono: true });
  const outs = [['Interactive docs', 'Swagger UI / Redoc', 40, 50], ['Client SDKs', 'generated code', 40, 280], ['Mock server', 'frontend starts early', 740, 50], ['Contract tests', 'implementation matches?', 740, 280], ['Design review', 'consumers comment', 390, 330]];
  for (const [t, d, bx, by] of outs) {
    s += box(bx, by, 200, 74, t, { color: C.purple, sub: d });
    s += arrow(490 + (bx - 390) * 0.25, by < 150 ? 146 : 264, bx + 100, by < 150 ? by + 78 : by - 4, { color: C.green });
  }
  return svg(980, 430, s, { title: 'Design-first: one OpenAPI description, many uses' });
})();

D['16-naming'] = (() => {
  let s = '';
  const bad = ['POST /createBook', 'GET /getBooks?id=3', 'GET /deleteBook/3', 'POST /books/3/update', 'GET /Book_List', '200 {"error":"not found"}'];
  const good = ['POST /books', 'GET /books/3', 'DELETE /books/3', 'PATCH /books/3', 'GET /books', '404 + problem+json'];
  s += text(250, 70, '✘ RPC-style / inconsistent', { size: 16, bold: true, color: C.red }) + text(730, 70, '✔ Resource-oriented', { size: 16, bold: true, color: C.green });
  bad.forEach((b, i) => {
    const y = 115 + i * 50;
    s += box(70, y - 20, 360, 40, b, { color: C.red, mono: true, size: 14, bold: false });
    s += arrow(440, y, 540, y, { color: C.slate });
    s += box(550, y - 20, 360, 40, good[i], { color: C.green, mono: true, size: 14, bold: false });
  });
  return svg(980, 420, s, { title: 'Endpoint design: verbs belong in methods, not paths' });
})();

// ============================================================== Module 17: versioning
D['17-version-timeline'] = (() => {
  let s = '';
  s += `<line x1="40" y1="200" x2="950" y2="200" stroke="${C.line}" stroke-width="3"/>`;
  const ev = [[100, 'v0 released', C.slate], [300, 'v1 released', C.blue], [420, 'v0 deprecated', C.orange, 'Deprecation + Sunset headers'], [640, 'v0 sunset', C.red, 'v0 returns 410 Gone'], [760, 'v2 released', C.purple, 'v1 still supported']];
  ev.forEach(([ex, t, c, d], i) => {
    s += `<circle cx="${ex}" cy="200" r="11" fill="${c}"/>`;
    const up = i % 2 === 0;
    s += text(ex, up ? 160 : 240, t, { size: 14, bold: true, color: c });
    if (d) s += text(ex, up ? 136 : 264, d, { size: 12, color: C.muted });
  });
  s += `<rect x="100" y="290" width="540" height="22" rx="6" fill="${C.slate}" opacity=".35"/>` + text(370, 301, 'v0 lifetime', { size: 12, bold: true });
  s += `<rect x="300" y="320" width="650" height="22" rx="6" fill="${C.blue}" opacity=".35"/>` + text(620, 331, 'v1 lifetime', { size: 12, bold: true });
  s += `<rect x="760" y="350" width="190" height="22" rx="6" fill="${C.purple}" opacity=".35"/>` + text(855, 361, 'v2', { size: 12, bold: true });
  return svg(990, 400, s, { title: 'API lifecycle: versions overlap, old ones are deprecated and then sunset' });
})();

D['17-breaking-changes'] = (() => {
  let s = '';
  const safe = ['Add a new endpoint', 'Add an OPTIONAL request field', 'Add a field to a response', 'Add an optional query parameter', 'Add a new enum value (careful!)'];
  const brk = ['Remove or rename a field', 'Change a field\'s type ("3" → 3)', 'Make an optional field required', 'Change a URL or status code', 'Change default behaviour/sorting'];
  s += box(30, 60, 450, 300, null, { color: C.green });
  s += box(510, 60, 450, 300, null, { color: C.red });
  s += text(255, 92, '✔ Non-breaking (additive)', { size: 16, bold: true, color: C.green }) + text(735, 92, '✘ Breaking: needs a new version', { size: 16, bold: true, color: C.red });
  s += text(60, 220, safe.map((t) => `• ${t}`), { size: 14, anchor: 'start', lh: 40 }) + text(540, 220, brk.map((t) => `• ${t}`), { size: 14, anchor: 'start', lh: 40 });
  return svg(990, 385, s, { title: 'Breaking vs non-breaking changes' });
})();

D['17-cursor-vs-offset'] = (() => {
  let s = '';
  s += text(250, 70, 'Offset: page=2', { size: 16, bold: true, color: C.orange }) + text(740, 70, 'Cursor: after id 5', { size: 16, bold: true, color: C.green });
  const row = (bx, y, ids, hl, c) => ids.forEach((id, i) => {
    s += `<rect x="${bx + i * 44}" y="${y}" width="38" height="38" rx="6" fill="${hl.includes(id) ? c : C.slateSoft}" stroke="${C.line}"/>` + text(bx + i * 44 + 19, y + 19, String(id), { size: 13, bold: true, color: hl.includes(id) ? '#fff' : C.ink });
  });
  s += text(40, 120, 'page 1:', { size: 13, anchor: 'start', color: C.muted }); row(110, 101, [1, 2, 3, 4, 5], [1, 2, 3, 4, 5], C.blue);
  s += text(40, 175, 'new item 0 inserted at the top…', { size: 13, anchor: 'start', color: C.red });
  s += text(40, 225, 'page 2:', { size: 13, anchor: 'start', color: C.muted }); row(110, 206, [5, 6, 7, 8, 9], [5, 6, 7, 8, 9], C.orange);
  s += text(250, 275, 'item 5 shown TWICE ✘', { size: 14, bold: true, color: C.red });
  s += text(540, 120, 'page 1:', { size: 13, anchor: 'start', color: C.muted }); row(600, 101, [1, 2, 3, 4, 5], [1, 2, 3, 4, 5], C.blue);
  s += text(540, 175, 'nextCursor = "after 5"', { size: 13, anchor: 'start', color: C.green, mono: true });
  s += text(540, 225, 'page 2:', { size: 13, anchor: 'start', color: C.muted }); row(600, 206, [6, 7, 8, 9, 10], [6, 7, 8, 9, 10], C.green);
  s += text(740, 275, 'no duplicates, fast at any depth ✔', { size: 14, bold: true, color: C.green });
  return svg(1000, 310, s, { title: 'Offset vs cursor pagination when data changes' });
})();

// ============================================================== Module 18: async + webhooks
D['18-async-job'] = sequence({
  title: 'Long-running work: 202 Accepted + a job resource',
  actors: [{ name: 'Client', color: C.blue }, { name: 'API', color: C.purple }, { name: 'Worker', sub: 'background', color: C.orange }],
  colGap: 320,
  steps: [
    { from: 0, to: 1, label: ['POST /api/v1/exports {"format":"csv"}'] },
    { from: 1, to: 2, label: ['enqueue job_1'], color: C.orange },
    { from: 1, to: 0, dashed: true, label: ['202 Accepted', 'Location: /api/v1/jobs/job_1  Retry-After: 1'] },
    { from: 0, to: 1, label: ['GET /api/v1/jobs/job_1'] },
    { from: 1, to: 0, dashed: true, label: ['200 {"status":"running","progress":40}'] },
    { from: 2, to: 1, color: C.orange, label: ['done: result stored'] },
    { from: 0, to: 1, label: ['GET /api/v1/jobs/job_1'] },
    { from: 1, to: 0, dashed: true, label: ['200 {"status":"completed",', '  "links":{"result":"/api/v1/exports/job_1"}}'] },
    { from: 0, to: 1, label: ['GET /api/v1/exports/job_1'] },
    { from: 1, to: 0, dashed: true, label: ['200 text/csv …'] },
  ],
});

D['18-webhooks'] = sequence({
  title: 'Webhooks: the API calls YOU when something happens',
  actors: [{ name: 'Your app', sub: 'admin', color: C.blue }, { name: 'Bookshelf API', color: C.purple }, { name: 'Your receiver', sub: 'localhost:5050', color: C.teal }],
  colGap: 320,
  steps: [
    { from: 0, to: 1, label: ['POST /webhooks {url, events:["book.created"],', '  secret:"…"}'] },
    { from: 1, to: 0, dashed: true, label: ['201 Created  {id:"wh_1", …}'] },
    { note: '… later, anybody creates a book …', over: [0, 2] },
    { from: 1, to: 2, color: C.purple, label: ['POST /webhooks', 'Webhook-Id: evt_…  Webhook-Timestamp: 1765…', 'Webhook-Signature: v1=HMAC_SHA256(secret, id.ts.body)'] },
    { from: 2, to: 2, label: ['verify signature + timestamp', 'dedupe by event id'], color: C.teal },
    { from: 2, to: 1, dashed: true, label: ['204 No Content   (fast!)'] },
    { note: 'Non-2xx or timeout → the API retries (1s, 2s …). Deliveries are AT LEAST ONCE.', over: [1, 2] },
  ],
});

D['18-hmac'] = (() => {
  let s = '';
  s += box(30, 80, 250, 120, 'Sender (API)', { color: C.purple, sub: 'knows the shared secret' });
  s += box(700, 80, 250, 120, 'Receiver (you)', { color: C.teal, sub: 'knows the same secret' });
  s += labelChip(490, 90, 'id + "." + timestamp + "." + body', { mono: true, color: C.slate });
  s += arrow(284, 140, 696, 140, { color: C.purple, label: 'body + headers incl. signature', mono: false, dy: 14 });
  s += note(30, 230, 920, 100, ['Receiver recomputes HMAC_SHA256(secret, id.timestamp.rawBody) and compares in CONSTANT time.', 'Match → genuine and unmodified.   Mismatch → 401.', 'Timestamp older than 5 minutes → reject (stops replay attacks).', 'Always sign the RAW body bytes. Re-serialised JSON may differ!'], { anchor: 'start', size: 13.5 });
  return svg(980, 350, s, { title: 'How webhook signatures (HMAC) work' });
})();

// ============================================================== Module 19: production
D['19-production'] = (() => {
  let s = '';
  s += box(20, 160, 130, 80, 'Clients', { color: C.blue, icon: '👥' });
  s += box(200, 150, 160, 100, 'API gateway', { color: C.teal, sub: 'TLS · auth · rate limit', subSize: 11 });
  s += box(410, 150, 140, 100, 'Load balancer', { color: C.slate, sub: 'health checks', subSize: 11 });
  for (let i = 0; i < 3; i++) s += box(610, 60 + i * 105, 150, 80, `API instance ${i + 1}`, { color: C.purple, sub: 'stateless', size: 13 });
  s += box(820, 100, 150, 80, 'Database', { color: C.orange, icon: '🗄️' });
  s += box(820, 220, 150, 80, 'Cache / queue', { color: C.pink, sub: 'Redis, etc.', size: 13 });
  s += box(330, 320, 420, 70, 'Observability: logs · metrics · traces · alerts', { color: C.green, size: 14 });
  s += arrow(154, 200, 196, 200, { color: C.blue }) + arrow(364, 200, 406, 200, { color: C.teal });
  for (let i = 0; i < 3; i++) s += arrow(554, 200, 606, 100 + i * 105, { color: C.slate, sw: 1.6 });
  s += arrow(764, 120, 816, 140, { color: C.orange, sw: 1.6 }) + arrow(764, 240, 816, 260, { color: C.pink, sw: 1.6 });
  s += p('M685 300 V316', { color: C.green });
  return svg(990, 410, s, { title: 'A production API deployment' });
})();

D['19-token-bucket'] = (() => {
  let s = '';
  s += `<path d="M380 110 L380 300 Q380 320 400 320 L580 320 Q600 320 600 300 L600 110" fill="${C.blueSoft}" stroke="${C.blue}" stroke-width="3"/>`;
  for (let i = 0; i < 6; i++) s += `<circle cx="${420 + (i % 3) * 70}" cy="${290 - Math.floor(i / 3) * 50}" r="20" fill="${C.orange}"/>` + text(420 + (i % 3) * 70, 290 - Math.floor(i / 3) * 50, '🪙', { size: 16 });
  s += text(490, 90, 'bucket: capacity 10 tokens', { size: 14, bold: true, color: C.blue });
  s += arrow(250, 60, 380, 120, { color: C.green, label: '+1 token / second', mono: false });
  s += arrow(600, 250, 760, 250, { color: C.purple, label: 'each request takes 1', mono: false });
  s += note(660, 290, 300, 70, ['bucket empty → 429', 'Retry-After: time until refill'], { anchor: 'start', size: 13.5 });
  s += note(40, 200, 300, 80, ['Allows bursts up to capacity,', 'steady rate over time.', 'Per client (API key / user / IP).'], { anchor: 'start', size: 13.5 });
  return svg(990, 380, s, { title: 'Token bucket rate limiting' });
})();

D['19-observability'] = annotated({
  title: 'Structured access log: one JSON object per request',
  width: 1000, codeWidth: 600,
  lines: [
    { t: '{"time":"2026-05-02T10:14:07.120Z",', color: '#e2e8f0', note: 'when (ISO 8601, UTC)' },
    { t: ' "level":"info",', color: '#e2e8f0', note: 'severity: debug/info/warn/error' },
    { t: ' "requestId":"req_8f3a2c",', color: '#fcd34d', note: 'correlates logs across services' },
    { t: ' "method":"POST","path":"/tasks",', color: '#7dd3fc', note: 'what was asked' },
    { t: ' "status":201,"durationMs":12.4,', color: '#86efac', note: 'outcome + latency (golden signals)' },
    { t: ' "user":"u_42","ip":"10.0.3.7"}', color: '#c4b5fd', note: 'who: never log passwords or tokens!' },
  ],
});

// ============================================================== Module 20: capstone
D['20-domain'] = (() => {
  let s = '';
  s += box(40, 110, 230, 150, 'Member', { color: C.blue, sub: 'id · name · email · maxLoans' });
  s += box(380, 110, 230, 150, 'Loan', { color: C.purple, sub: 'id · memberId · bookId · dueAt · returnedAt' , subSize: 11 });
  s += box(720, 110, 230, 150, 'Book', { color: C.orange, sub: 'id · title · author · copies' });
  s += arrow(274, 185, 376, 185, { color: C.slate, label: '1 → many', mono: false });
  s += arrow(716, 185, 614, 185, { color: C.slate, label: '1 → many', mono: false });
  s += note(40, 300, 910, 90, ['Rules: a member may hold at most 3 active loans (409) · a book cannot be lent if no copies are free (409)', 'a returned loan cannot be returned again (409) · overdue = dueAt < now and not returned', 'Endpoints: /members, /books, /loans, POST /loans/{id}/return, GET /members/{id}/loans'], { anchor: 'start', size: 13.5 });
  return svg(990, 410, s, { title: 'Capstone domain: Library Lending API' });
})();

D['20-loan-states'] = (() => {
  let s = '';
  s += box(60, 130, 180, 80, 'active', { color: C.blue, mono: true });
  s += box(400, 40, 180, 80, 'overdue', { color: C.red, mono: true, sub: 'derived: dueAt < now' });
  s += box(400, 220, 180, 80, 'returned', { color: C.green, mono: true });
  s += box(740, 130, 200, 80, 'POST /loans/{id}/return', { color: C.slate, mono: true, size: 12.5, sub: 'again → 409' });
  s += arrow(244, 150, 396, 90, { color: C.red, label: 'time passes', mono: false });
  s += arrow(244, 190, 396, 250, { color: C.green, label: 'POST …/return', dy: 16 });
  s += arrow(490, 124, 490, 216, { color: C.green, label: 'POST …/return', dx: 70 });
  s += arrow(584, 260, 736, 185, { color: C.slate });
  s += arrow(20, 170, 56, 170, { color: C.blue }) + text(30, 140, 'POST /loans', { size: 12, mono: true, anchor: 'start' });
  return svg(990, 330, s, { title: 'A loan\'s lifecycle' });
})();

D['00-course-setup'] = (() => {
  let s = '';
  s += box(330, 50, 320, 330, null, { color: C.slate, fill: '#fff' });
  s += text(490, 78, 'Your PC', { size: 16, bold: true });
  s += box(360, 100, 260, 70, 'Course app', { color: C.blue, sub: 'http://localhost:3000', subMono: true });
  s += box(360, 190, 260, 70, 'Practice API', { color: C.purple, sub: 'http://localhost:4000', subMono: true });
  s += box(360, 280, 260, 70, 'Your projects', { color: C.teal, sub: 'ports 5000, 5050, 5100…', subMono: true });
  s += box(30, 100, 220, 80, 'Browser', { color: C.blue, icon: '🌐' });
  s += box(30, 220, 220, 80, 'Terminal + editor', { color: C.slate, icon: '⌨️' });
  s += box(730, 150, 220, 110, 'npm start', { color: C.green, sub: 'starts both servers', mono: true });
  s += arrow(254, 140, 356, 135, { color: C.blue }) + arrow(254, 250, 356, 225, { color: C.slate }) + arrow(254, 270, 356, 310, { color: C.slate });
  s += arrow(726, 190, 624, 135, { color: C.green }) + arrow(726, 220, 624, 225, { color: C.green });
  s += note(30, 400, 920, 40, 'No internet, cloud account or database needed: everything runs locally.', { size: 14 });
  return svg(980, 460, s, { title: 'How the course runs on a single PC' });
})();

D['00-learning-loop'] = (() => {
  let s = '';
  const st = [['📖 Learn', 'lesson + diagrams', C.blue], ['🧪 Do', 'Playground / curl / code', C.teal], ['✅ Check', 'grader + tests', C.green], ['🧠 Quiz', '80% to pass', C.purple]];
  const pos = [[400, 60], [700, 190], [400, 320], [100, 190]];
  st.forEach(([t, d, c], i) => { s += box(pos[i][0], pos[i][1], 190, 80, t, { color: c, sub: d, size: 17 }); });
  s += p('M590 100 Q700 100 790 186', { color: C.slate }) + p('M790 274 Q760 360 594 360', { color: C.slate }) + p('M396 360 Q200 360 195 274', { color: C.slate }) + p('M195 186 Q200 100 396 100', { color: C.slate });
  s += text(495, 230, ['repeat for each', 'of the 20 modules'], { size: 14, color: C.muted });
  return svg(990, 430, s, { title: 'The learning loop in every module' });
})();

// ------------------------------------------------------------------ write
let n = 0;
for (const [name, content] of Object.entries(D)) {
  fs.writeFileSync(path.join(OUT, `${name}.svg`), content);
  n++;
}
fs.writeFileSync(path.join(OUT, '..', 'gallery.html'), `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Diagram gallery</title>
<style>body{font-family:system-ui;background:#eef2f7;margin:20px}figure{background:#fff;border-radius:12px;padding:12px;margin:0 0 20px;display:inline-block;max-width:100%}img{max-width:100%}figcaption{font:12px monospace;color:#475569}</style></head>
<body><h1>Course diagrams (${n})</h1>${Object.keys(D).map((k) => `<figure><img src="/diagrams/${k}.svg"><figcaption>${k}.svg</figcaption></figure>`).join('<br>')}</body></html>`);
console.log(`Wrote ${n} diagrams to ${path.relative(process.cwd(), OUT)}`);
