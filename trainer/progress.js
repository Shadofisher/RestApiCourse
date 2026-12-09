'use strict';
// Stores the learner's progress in .progress.json at the course root.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, '.progress.json');

function load() {
  try {
    const p = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return { learner: p.learner || '', passed: p.passed || {}, quizzes: p.quizzes || {}, visited: p.visited || {}, startedAt: p.startedAt || new Date().toISOString() };
  } catch {
    return { learner: '', passed: {}, quizzes: {}, visited: {}, startedAt: new Date().toISOString() };
  }
}

function save(p) {
  fs.writeFileSync(FILE, JSON.stringify(p, null, 2));
}

function update(fn) {
  const p = load();
  fn(p);
  save(p);
  return p;
}

module.exports = { load, save, update, ROOT, FILE };
