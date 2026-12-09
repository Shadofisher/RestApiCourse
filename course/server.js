'use strict';
/**
 * Course app server: serves the single-page GUI and a small JSON API it uses
 * (syllabus, lessons, grading, quizzes, live request feed, progress).
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { render } = require('./markdown');
const { levels, modules } = require('./syllabus');
const endpoints = require('./endpoints');
const grader = require('../trainer/grader');
const quizzes = require('../trainer/quizzes');
const missions = require('../trainer/missions');
const progress = require('../trainer/progress');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(__dirname, 'public');
const LESSONS = path.join(ROOT, 'lessons');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

const XP = { mission: 10, tests: 50, mutation: 15, quiz: 30 };
const RANKS = [
  [0, 'Curious Beginner'], [150, 'HTTP Apprentice'], [400, 'API Consumer'], [700, 'API Builder'],
  [1000, 'API Craftsperson'], [1300, 'API Architect'], [1600, 'REST Expert'],
];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function lessonFile(id) {
  const f = fs.readdirSync(LESSONS).find((n) => n.startsWith(`${id}-`) && n.endsWith('.md'));
  return f ? path.join(LESSONS, f) : null;
}

function overview() {
  const p = progress.load();
  const sum = Object.fromEntries(grader.summary().map((s) => [s.id, s]));
  let xp = 0;
  for (const id of Object.keys(p.passed)) {
    const kind = /\.(L\d|client|bff|openapi|receiver|middleware|capstone)$/.test(id) ? 'tests'
      : /^13\./.test(id) ? 'mutation' : 'mission';
    xp += XP[kind];
  }
  for (const q of Object.values(p.quizzes)) if (q.pct >= grader.QUIZ_PASS) xp += XP.quiz;
  const mods = modules.map((m) => {
    const s = sum[m.id];
    const complete = s ? s.complete : !!p.visited[m.id];
    return { ...m, total: s ? s.total : 0, done: s ? s.done : 0, quiz: s ? s.quiz : null, hasQuiz: !!quizzes[m.id], complete, visited: !!p.visited[m.id] };
  });
  const rank = RANKS.filter(([min]) => xp >= min).pop()[1];
  const nextRank = RANKS.find(([min]) => xp < min) || null;
  return { learner: p.learner, startedAt: p.startedAt, xp, rank, nextRank, levels, modules: mods };
}

function lesson(id) {
  const meta = modules.find((m) => m.id === id);
  if (!meta) return null;
  const file = lessonFile(id);
  const md = file ? fs.readFileSync(file, 'utf8') : `# ${meta.title}\n\nThis lesson file is missing.`;
  const { html, toc } = render(md);
  const def = missions[id] || {};
  const p = progress.load();
  const items = [];
  for (const m of def.missions || []) items.push({ id: m.id, kind: 'mission', title: m.title, hint: m.hint, pass: !!p.passed[m.id] });
  for (const t of def.tests || []) items.push({ id: `${id}.${t.id}`, kind: 'tests', title: t.title, file: t.file, pass: !!p.passed[`${id}.${t.id}`] });
  if (def.mutation) {
    items.push({ id: `${id}.baseline`, kind: 'mutation', title: 'Your tests pass against the CORRECT Notes API', pass: !!p.passed[`${id}.baseline`] });
    for (const [bug, d] of def.mutation.bugs) items.push({ id: `${id}.${bug}`, kind: 'mutation', title: `Your tests catch the bug: ${d}`, pass: !!p.passed[`${id}.${bug}`] });
  }
  // Options are shuffled on every visit so the answer position cannot be memorised.
  // Each option keeps its original index (i), which is what gets graded.
  const quiz = (quizzes[id] || []).map(({ q, options }) => ({ q, options: shuffle(options.map((text, i) => ({ i, text }))) }));
  const idx = modules.findIndex((m) => m.id === id);
  return {
    ...meta, html, toc, items, quiz, quizResult: p.quizzes[id] || null,
    prev: modules[idx - 1] ? { id: modules[idx - 1].id, title: modules[idx - 1].title } : null,
    next: modules[idx + 1] ? { id: modules[idx + 1].id, title: modules[idx + 1].title } : null,
  };
}

function createCourseApp() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname;
      const json = (status, data) => {
        const body = JSON.stringify(data);
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(body);
      };
      const readJson = async () => {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const raw = Buffer.concat(chunks).toString('utf8');
        return raw ? JSON.parse(raw) : {};
      };

      if (p === '/gui/overview' && req.method === 'GET') return json(200, overview());
      if (p === '/gui/endpoints' && req.method === 'GET') return json(200, endpoints);

      let m;
      if ((m = /^\/gui\/lessons\/(\d\d)$/.exec(p)) && req.method === 'GET') {
        const l = lesson(m[1]);
        if (!l) return json(404, { error: 'No such module' });
        progress.update((pr) => { pr.visited[m[1]] = pr.visited[m[1]] || new Date().toISOString(); });
        return json(200, l);
      }
      if ((m = /^\/gui\/reference\/([\w-]+)$/.exec(p)) && req.method === 'GET') {
        const f = path.join(ROOT, 'reference', `${m[1]}.md`);
        if (!fs.existsSync(f)) return json(404, { error: 'No such reference page' });
        return json(200, render(fs.readFileSync(f, 'utf8')));
      }
      if ((m = /^\/gui\/check\/(\d\d)$/.exec(p)) && req.method === 'POST') {
        return json(200, await grader.check(m[1]));
      }
      if ((m = /^\/gui\/quiz\/(\d\d)$/.exec(p)) && req.method === 'POST') {
        const { answers } = await readJson();
        return json(200, grader.gradeQuiz(m[1], answers || []));
      }
      if (p === '/gui/profile' && req.method === 'POST') {
        const { learner } = await readJson();
        progress.update((pr) => { pr.learner = String(learner || '').slice(0, 80); });
        return json(200, { ok: true });
      }
      if (p === '/gui/reset-practice-api' && req.method === 'POST') {
        const r = await fetch(`${grader.API}/__trainer/reset`, { method: 'POST' }).then((x) => x.json()).catch(() => ({ message: 'Practice API not reachable.' }));
        return json(200, r);
      }
      if (p === '/gui/feed' && req.method === 'GET') return feed(req, res);

      // static files
      let file = p === '/' ? '/index.html' : p;
      if (file.startsWith('/diagrams/')) file = path.join(PUBLIC, 'diagrams', path.basename(file));
      else file = path.join(PUBLIC, path.normalize(file).replace(/^([/\\])+/, ''));
      if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        return res.end('Not found');
      }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(file).pipe(res);
    } catch (err) {
      console.error(err);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });
}

/** Server-Sent Events stream of requests hitting the practice API. */
function feed(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  let since = 0;
  let first = true;
  let up = null;
  const tick = async () => {
    try {
      const r = await fetch(`${grader.API}/__trainer/log?since=${since}`, { signal: AbortSignal.timeout(2000) });
      const { data } = await r.json();
      if (up !== true) { up = true; res.write(`event: status\ndata: {"up":true}\n\n`); }
      if (data.length) {
        since = data[data.length - 1].seq;
        const send = first ? data.slice(-30) : data;
        for (const e of send) res.write(`data: ${JSON.stringify(e)}\n\n`);
      }
      first = false;
    } catch {
      if (up !== false) { up = false; res.write(`event: status\ndata: {"up":false}\n\n`); }
    }
  };
  tick();
  const timer = setInterval(tick, 700);
  req.on('close', () => clearInterval(timer));
}

module.exports = { createCourseApp };
