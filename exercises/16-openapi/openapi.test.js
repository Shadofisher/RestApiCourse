'use strict';
// Grader for module 16: checks that openapi.json fully and correctly describes the Tasks API.
const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = process.env.TRAINER_SOLUTIONS
  ? path.join(__dirname, '..', '..', 'solutions', '16-openapi', 'openapi.json')
  : path.join(__dirname, 'openapi.json');

let doc;
const resolve = (obj) => {
  let o = obj;
  for (let i = 0; o && o.$ref && i < 10; i++) {
    assert.match(o.$ref, /^#\//, `Only local $refs are supported: ${o.$ref}`);
    o = o.$ref.slice(2).split('/').reduce((acc, k) => (acc ? acc[k.replace(/~1/g, '/').replace(/~0/g, '~')] : undefined), doc);
    assert.ok(o, `$ref ${obj.$ref} does not resolve to anything`);
  }
  return o;
};
const op = (p, m) => {
  const item = doc.paths && doc.paths[p];
  assert.ok(item, `paths must contain "${p}"`);
  assert.ok(item[m], `"${p}" must have a "${m}" operation`);
  return item[m];
};
const response = (o, code) => {
  assert.ok(o.responses && o.responses[code], `operation ${o.operationId || ''} must document a ${code} response`);
  return resolve(o.responses[code]);
};

describe('Module 16: OpenAPI description of the Tasks API', () => {
  before(() => {
    const text = fs.readFileSync(file, 'utf8');
    try { doc = JSON.parse(text); } catch (e) { assert.fail(`openapi.json is not valid JSON: ${e.message}`); }
  });

  it('is an OpenAPI 3.x document with info and servers', () => {
    assert.match(String(doc.openapi), /^3\.[01]\.\d+$/, 'openapi must be "3.0.x" or "3.1.x"');
    assert.ok(doc.info && doc.info.title && doc.info.version, 'info.title and info.version are required');
    assert.ok(doc.info.description && !/TODO/.test(doc.info.description), 'Write a real info.description');
    assert.ok(Array.isArray(doc.servers) && doc.servers[0] && doc.servers[0].url, 'Declare at least one server url');
  });

  it('documents every Tasks endpoint', () => {
    for (const m of ['get', 'post']) op('/tasks', m);
    for (const m of ['get', 'put', 'patch', 'delete']) op('/tasks/{id}', m);
  });

  it('every operation has a unique operationId and a summary', () => {
    const ids = [];
    for (const [p, item] of Object.entries(doc.paths)) {
      for (const [m, o] of Object.entries(item)) {
        if (!['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(m)) continue;
        assert.ok(o.operationId, `${m.toUpperCase()} ${p} needs an operationId`);
        assert.ok(o.summary, `${m.toUpperCase()} ${p} needs a summary`);
        ids.push(o.operationId);
      }
    }
    assert.equal(new Set(ids).size, ids.length, 'operationIds must be unique');
  });

  it('/tasks/{id} declares the required integer path parameter "id"', () => {
    const item = doc.paths['/tasks/{id}'];
    for (const m of ['get', 'put', 'patch', 'delete']) {
      const params = [...(item.parameters || []), ...(item[m].parameters || [])].map(resolve);
      const id = params.find((x) => x.name === 'id' && x.in === 'path');
      assert.ok(id, `${m.toUpperCase()} /tasks/{id} must have a path parameter "id" (on the path item or the operation)`);
      assert.equal(id.required, true, 'Path parameters must be required: true');
      assert.equal(resolve(id.schema || {}).type, 'integer', 'id is an integer');
    }
  });

  it('GET /tasks documents the query parameters done, priority, q, sort, page, limit', () => {
    const names = (op('/tasks', 'get').parameters || []).map(resolve).filter((x) => x.in === 'query').map((x) => x.name);
    for (const n of ['done', 'priority', 'q', 'sort', 'page', 'limit']) assert.ok(names.includes(n), `missing query parameter "${n}"`);
  });

  it('components.schemas.Task describes a task (priority is an enum)', () => {
    const task = resolve(doc.components?.schemas?.Task || {});
    assert.equal(task.type, 'object', 'Define components.schemas.Task as an object');
    for (const f of ['id', 'title', 'done', 'priority', 'createdAt', 'updatedAt']) {
      assert.ok(task.properties && task.properties[f], `Task.properties must include "${f}"`);
    }
    assert.deepEqual([...resolve(task.properties.priority).enum].sort(), ['high', 'low', 'medium'], 'priority: enum [low, medium, high]');
    assert.equal(resolve(task.properties.title).type, 'string');
    assert.equal(resolve(task.properties.done).type, 'boolean');
  });

  it('POST /tasks has a required JSON request body whose schema requires title', () => {
    const o = op('/tasks', 'post');
    const body = resolve(o.requestBody || {});
    assert.equal(body.required, true, 'requestBody.required must be true');
    const schema = resolve(body.content?.['application/json']?.schema || {});
    assert.ok((schema.required || []).includes('title'), 'The request schema must list "title" as required');
    assert.ok(!(schema.required || []).includes('id'), 'Clients do not send the id');
  });

  it('documents the important responses of each operation', () => {
    const post = op('/tasks', 'post');
    const created = response(post, '201');
    assert.ok(created.headers && created.headers.Location, '201 must document the Location header');
    response(post, '422');
    response(op('/tasks', 'get'), '200');
    response(op('/tasks/{id}', 'get'), '200');
    response(op('/tasks/{id}', 'get'), '404');
    response(op('/tasks/{id}', 'delete'), '204');
    for (const m of ['put', 'patch']) { response(op('/tasks/{id}', m), '200'); response(op('/tasks/{id}', m), '404'); response(op('/tasks/{id}', m), '422'); }
  });

  it('errors use application/problem+json with a Problem schema', () => {
    const r = response(op('/tasks/{id}', 'get'), '404');
    const schema = resolve(r.content?.['application/problem+json']?.schema || {});
    assert.ok(schema.properties && schema.properties.title && schema.properties.status, '404 content must be application/problem+json with title and status');
  });

  it('write operations declare bearer security', () => {
    const scheme = Object.values(doc.components?.securitySchemes || {}).map(resolve).find((s) => s.type === 'http' && String(s.scheme).toLowerCase() === 'bearer');
    assert.ok(scheme, 'Add components.securitySchemes with { "type": "http", "scheme": "bearer" }');
    for (const [p, m] of [['/tasks', 'post'], ['/tasks/{id}', 'put'], ['/tasks/{id}', 'patch'], ['/tasks/{id}', 'delete']]) {
      const sec = op(p, m).security || doc.security;
      assert.ok(Array.isArray(sec) && sec.length, `${m.toUpperCase()} ${p} must require security`);
    }
  });

  it('every $ref resolves', () => {
    const walk = (o) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        if (o.$ref) resolve(o);
        Object.values(o).forEach(walk);
      }
    };
    walk(doc);
  });
});
