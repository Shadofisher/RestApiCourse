'use strict';
/**
 * Builds a static, shareable read-only version of the course into dist-site/
 * (lessons, diagrams, quizzes and reference pages; no servers needed).
 *   node course/site/build.js
 * The graded hands-on parts still need the full course package (npm start).
 */
const fs = require('node:fs');
const path = require('node:path');
const { render } = require('../markdown');
const { levels, modules } = require('../syllabus');
const quizzes = require('../../trainer/quizzes');
const missions = require('../../trainer/missions');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'dist-site');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'diagrams'), { recursive: true });

const fix = (html) => html
  .replace(/<button class="btn-run"[^>]*>.*?<\/button>/g, '')
  .replace(/href="#\/module\/(\d\d)"/g, 'href="#module-$1"')
  .replace(/href="#\/ref\/([\w-]+)"/g, 'href="#ref-$1"')
  .replace(/src="\/diagrams\//g, 'src="diagrams/');

const lessonsDir = path.join(ROOT, 'lessons');
let missionCount = 0;
const outModules = modules.map((m) => {
  const file = fs.readdirSync(lessonsDir).find((f) => f.startsWith(`${m.id}-`));
  const { html, toc } = render(fs.readFileSync(path.join(lessonsDir, file), 'utf8'));
  const def = missions[m.id] || {};
  missionCount += (def.missions || []).length;
  return {
    ...m,
    html: fix(html),
    toc,
    graded: [...(def.missions || []).map((x) => x.title), ...(def.tests || []).map((t) => t.title), ...(def.mutation ? ['Mutation-graded test suite (7 hidden bugs)'] : [])],
    quiz: quizzes[m.id] || [],
  };
});

const refs = {};
for (const [name, title] of [['how-to-use', 'How to use'], ['cheatsheet', 'Cheat sheet'], ['glossary', 'Glossary'], ['powershell', 'PowerShell guide']]) {
  const { html, toc } = render(fs.readFileSync(path.join(ROOT, 'reference', `${name}.md`), 'utf8'));
  refs[name] = { title, html: fix(html), toc };
}

const diagrams = fs.readdirSync(path.join(ROOT, 'course', 'public', 'diagrams')).filter((f) => f.endsWith('.svg'));
for (const d of diagrams) fs.copyFileSync(path.join(ROOT, 'course', 'public', 'diagrams', d), path.join(OUT, 'diagrams', d));

const stats = {
  modules: modules.length,
  hours: Math.round(modules.reduce((a, m) => a + m.minutes, 0) / 60),
  missions: missionCount,
  projects: 9,
  questions: Object.values(quizzes).reduce((a, q) => a + q.length, 0),
  diagrams: diagrams.length,
};

fs.writeFileSync(path.join(OUT, 'data.json'), JSON.stringify({ levels, modules: outModules, refs, stats }));
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(OUT, 'index.html'));
console.log(`Site built in ${path.relative(ROOT, OUT)}: ${outModules.length} modules, ${diagrams.length} diagrams, ${stats.questions} quiz questions`);
