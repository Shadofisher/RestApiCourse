'use strict';
/**
 * The Notes API - the system under test for module 14. DO NOT EDIT.
 *
 * This implementation is correct... unless the grader sets NOTES_BUG to inject
 * one deliberate bug ("mutant"). Your test suite must pass against the correct
 * API and FAIL against every mutant. (Peeking at the bug list in
 * trainer/missions.js is allowed. Real bugs do not announce themselves, though!)
 *
 * Specification
 *   GET    /notes?page=1&limit=10   200 { data: [note], meta: { page, limit, total } }
 *   POST   /notes                   201 + Location: /notes/{id}, body = the note
 *                                   body: { title: non-empty string (required), body?: string }
 *                                   invalid -> 422 problem+json with errors[]
 *   GET    /notes/{id}              200 note | 404 problem+json
 *   PATCH  /notes/{id}              200 note (only the fields sent change) | 404 | 422
 *   DELETE /notes/{id}              204 (no body) | 404
 *   note = { id, title, body, createdAt }
 */
const http = require('node:http');

function createNotesApi() {
  const bug = process.env.NOTES_BUG || '';
  const notes = new Map();
  let nextId = 1;

  const send = (res, status, data, headers = {}) => {
    const body = data === undefined ? '' : JSON.stringify(data);
    res.writeHead(status, { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers });
    res.end(body);
  };
  const problem = (res, status, title, extra = {}) =>
    send(res, status, { type: 'about:blank', title, status, ...extra }, { 'Content-Type': 'application/problem+json' });

  const validate = (input, partial) => {
    const errors = [];
    if (!partial || input.title !== undefined) {
      const emptyOk = bug === 'accepts-empty-title';
      if (typeof input.title !== 'string' || (!emptyOk && !input.title.trim())) errors.push({ field: 'title', message: 'Required non-empty string.' });
    }
    if (input.body !== undefined && typeof input.body !== 'string') errors.push({ field: 'body', message: 'Must be a string.' });
    return errors;
  };

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const chunks = [];
    for await (const c of req) chunks.push(c);
    let input = {};
    if (chunks.length) {
      try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return problem(res, 400, 'Bad Request'); }
    }
    const m = /^\/notes(?:\/(\d+))?$/.exec(url.pathname);
    if (!m) return problem(res, 404, 'Not Found');
    const id = m[1] ? Number(m[1]) : null;

    if (id === null && req.method === 'GET') {
      const page = Math.max(1, Number(url.searchParams.get('page') || 1));
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 10)));
      const all = [...notes.values()];
      const offset = bug === 'pagination-off-by-one' ? 0 : (page - 1) * limit;
      return send(res, 200, { data: all.slice(offset, offset + limit), meta: { page, limit, total: all.length } });
    }
    if (id === null && req.method === 'POST') {
      const errors = validate(input, false);
      if (errors.length) return problem(res, 422, 'Unprocessable Content', { errors });
      const note = { id: nextId++, title: input.title, body: input.body ?? '', createdAt: new Date().toISOString() };
      notes.set(note.id, note);
      const headers = bug === 'missing-location' ? {} : { Location: `/notes/${note.id}` };
      return send(res, bug === 'wrong-create-status' ? 200 : 201, note, headers);
    }
    if (id !== null) {
      const note = notes.get(id);
      if (!note) {
        if (bug === 'missing-returns-200' && req.method === 'GET') return send(res, 200, null);
        return problem(res, 404, 'Not Found');
      }
      if (req.method === 'GET') return send(res, 200, note);
      if (req.method === 'PATCH') {
        const errors = validate(input, true);
        if (errors.length) return problem(res, 422, 'Unprocessable Content', { errors });
        if (bug === 'patch-replaces') {
          note.title = input.title ?? note.title;
          note.body = input.body ?? '';
        } else {
          if (input.title !== undefined) note.title = input.title;
          if (input.body !== undefined) note.body = input.body;
        }
        return send(res, 200, note);
      }
      if (req.method === 'DELETE') {
        if (bug !== 'delete-does-nothing') notes.delete(id);
        return send(res, 204);
      }
    }
    res.setHeader('Allow', id === null ? 'GET, POST' : 'GET, PATCH, DELETE');
    return problem(res, 405, 'Method Not Allowed');
  });
}

module.exports = { createNotesApi };
