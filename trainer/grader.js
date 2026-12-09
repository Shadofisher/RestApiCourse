'use strict';
/**
 * The grading engine, shared by the command line (trainer.js) and the course app.
 * Returns structured results; callers decide how to display them.
 */
const path = require('node:path');
const { spawn } = require('node:child_process');
const missions = require('./missions');
const quizzes = require('./quizzes');
const progress = require('./progress');

const ROOT = progress.ROOT;
const API = process.env.PRACTICE_API_URL || 'http://localhost:4000';
const QUIZ_PASS = 0.8;

const pad = (id) => String(id).padStart(2, '0');

async function fetchLog() {
  const res = await fetch(`${API}/__trainer/log`, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error(`Practice API answered ${res.status}`);
  return res.json();
}

/** Runs one node:test file. Resolves { ok, output }. */
function runTestFile(file, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--test', '--test-force-exit', '--test-reporter=spec', file], {
      cwd: ROOT,
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', ...env },
    });
    let output = '';
    child.stdout.on('data', (d) => { output += d; });
    child.stderr.on('data', (d) => { output += d; });
    const timer = setTimeout(() => child.kill(), 120_000);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, output: output.replace(/\x1b\[[0-9;]*m/g, '') });
    });
  });
}

/**
 * Grade a module. Returns:
 * { lesson, title, items: [{ id, kind, title, pass, hint?, output? }], apiDown?, passedAll }
 */
async function check(lessonId, { solutions = false } = {}) {
  const lesson = pad(lessonId);
  const def = missions[lesson];
  if (!def) throw new Error(`Unknown module "${lessonId}". Modules are 01-18.`);
  const items = [];
  const result = { lesson, title: def.title, items };

  if (def.missions && !solutions) {
    let log = null;
    let extra = {};
    try {
      const data = await fetchLog();
      log = data.data;
      extra = { deliveries: data.deliveries };
    } catch {
      result.apiDown = true;
    }
    for (const m of def.missions) {
      const pass = log ? !!safe(() => m.check(log, extra)) : false;
      items.push({ id: m.id, kind: 'mission', title: m.title, pass, hint: m.hint });
    }
  }

  if (def.tests) {
    for (const t of def.tests) {
      const r = await runTestFile(t.file, solutions ? { TRAINER_SOLUTIONS: '1' } : {});
      items.push({ id: `${lesson}.${t.id}`, kind: 'tests', title: t.title, pass: r.ok, output: r.output, file: t.file });
      if (!r.ok) break; // later levels build on earlier ones
    }
  }

  if (def.mutation) {
    const mu = def.mutation;
    const file = solutions ? mu.solutionFile : mu.testFile;
    const baseline = await runTestFile(file, {});
    items.push({ id: `${lesson}.baseline`, kind: 'mutation', title: 'Your tests pass against the CORRECT Notes API', pass: baseline.ok, output: baseline.output });
    if (baseline.ok) {
      for (const [bug, description] of mu.bugs) {
        const r = await runTestFile(file, { NOTES_BUG: bug });
        items.push({ id: `${lesson}.${bug}`, kind: 'mutation', title: `Your tests catch the bug: ${description}`, pass: !r.ok,
          hint: r.ok ? 'All your tests still passed with this bug present - add a test that would fail.' : undefined });
      }
    }
  }

  result.passedAll = items.length > 0 && items.every((i) => i.pass);
  if (!solutions) {
    progress.update((p) => {
      for (const i of items) if (i.pass) p.passed[i.id] = p.passed[i.id] || new Date().toISOString();
    });
  }
  return result;
}

function safe(fn) {
  try { return fn(); } catch { return false; }
}

/** Grade quiz answers (array of option indexes). Saves best score. */
function gradeQuiz(lessonId, answers) {
  const lesson = pad(lessonId);
  const qs = quizzes[lesson];
  if (!qs) throw new Error(`No quiz for module ${lesson}`);
  const results = qs.map((q, i) => ({ correct: answers[i] === q.answer, answer: q.answer, explain: q.explain }));
  const score = results.filter((r) => r.correct).length;
  const pct = score / qs.length;
  progress.update((p) => {
    const prev = p.quizzes[lesson];
    if (!prev || pct > prev.pct) p.quizzes[lesson] = { score, total: qs.length, pct, at: new Date().toISOString() };
  });
  return { lesson, score, total: qs.length, pct, passed: pct >= QUIZ_PASS, results };
}

/** Summary of every module for dashboards. */
function summary() {
  const p = progress.load();
  return Object.entries(missions).sort(([a], [b]) => a.localeCompare(b)).map(([id, def]) => {
    const ids = gradeableIds(id, def);
    const done = ids.filter((x) => p.passed[x]).length;
    const quiz = p.quizzes[id] || null;
    const hasQuiz = !!quizzes[id];
    const complete = done === ids.length && (!hasQuiz || (quiz && quiz.pct >= QUIZ_PASS));
    return { id, title: def.title, total: ids.length, done, quiz, hasQuiz, complete, visited: !!p.visited[id] };
  });
}

function gradeableIds(id, def) {
  const ids = [];
  for (const m of def.missions || []) ids.push(m.id);
  for (const t of def.tests || []) ids.push(`${id}.${t.id}`);
  if (def.mutation) {
    ids.push(`${id}.baseline`);
    for (const [bug] of def.mutation.bugs) ids.push(`${id}.${bug}`);
  }
  return ids;
}

module.exports = { check, gradeQuiz, summary, runTestFile, pad, QUIZ_PASS, API };
