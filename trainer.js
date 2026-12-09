#!/usr/bin/env node
'use strict';
/**
 * REST API Developer Course - command line companion.
 * Everything here is also available in the course app (npm start).
 *
 *   node trainer.js help
 */
const readline = require('node:readline/promises');
const { execSync } = require('node:child_process');
const net = require('node:net');
const grader = require('./trainer/grader');
const missions = require('./trainer/missions');
const quizzes = require('./trainer/quizzes');
const progress = require('./trainer/progress');

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const c = { green: paint(32), red: paint(31), yellow: paint(33), cyan: paint(36), bold: paint(1), dim: paint(2) };
const OK = c.green('✔');
const FAIL = c.red('✘');

const commands = {
  help, check, quiz, status, reset, doctor, token, selftest,
  start: () => require('./course/launch'),
};

async function main() {
  const [cmd = 'help', ...args] = process.argv.slice(2);
  const fn = commands[cmd];
  if (!fn) {
    console.error(`Unknown command "${cmd}".\n`);
    return help();
  }
  await fn(...args);
}

function help() {
  console.log(`
${c.bold('REST API Developer Course')} - command line companion

  ${c.cyan('npm start')}                 Launch the course app + practice API (recommended)
  ${c.cyan('npm run doctor')}            Check this PC has everything the course needs
  ${c.cyan('npm run api')}               Run only the practice API (http://localhost:4000)
  ${c.cyan('npm run check -- 03')}       Grade module 03 (missions and/or code)
  ${c.cyan('npm run quiz -- 03')}        Take the module 03 quiz in the terminal
  ${c.cyan('npm run status')}            Show your progress
  ${c.cyan('npm run reset')}             Reset practice API data and request log
  ${c.cyan('node trainer.js token editor')}  Print a fresh bearer token (reader|editor|admin)
  ${c.cyan('npm run selftest')}          Instructor: verify all reference solutions pass
`);
}

async function check(id) {
  if (!id) return console.error('Which module? e.g.  npm run check -- 03');
  const r = await grader.check(id);
  console.log(`\n${c.bold(`Module ${r.lesson}: ${r.title}`)}\n`);
  if (r.apiDown) {
    console.log(c.yellow('  The practice API is not reachable at ' + grader.API + '.'));
    console.log(c.yellow('  Start it with "npm start" (or "npm run api") in another terminal, then check again.\n'));
  }
  for (const i of r.items) {
    console.log(`  ${i.pass ? OK : FAIL} ${i.title}`);
    if (!i.pass && i.hint) console.log(c.dim(`      hint: ${i.hint}`));
    if (!i.pass && i.output) console.log(c.dim(indent(trimOutput(i.output), 6)));
  }
  const passed = r.items.filter((i) => i.pass).length;
  console.log(`\n  ${passed}/${r.items.length} complete${r.passedAll ? c.green('  - module complete!') : ''}\n`);
  process.exitCode = r.passedAll ? 0 : 1;
}

function trimOutput(out) {
  const lines = out.split('\n').filter((l) => l.trim());
  return lines.slice(0, 60).join('\n') + (lines.length > 60 ? '\n...' : '');
}
const indent = (s, n) => s.split('\n').map((l) => ' '.repeat(n) + l).join('\n');

async function quiz(id) {
  const lesson = grader.pad(id || '');
  const qs = quizzes[lesson];
  if (!qs) return console.error('Which quiz? e.g.  npm run quiz -- 03');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log(`\n${c.bold(`Quiz - module ${lesson}: ${missions[lesson].title}`)}  (${qs.length} questions, pass mark 80%)\n`);
  const answers = [];
  for (const [n, q] of qs.entries()) {
    // shuffle the option order so answer positions cannot be memorised
    const order = q.options.map((_, i) => i).sort(() => Math.random() - 0.5);
    console.log(c.bold(`${n + 1}. ${q.q}`));
    order.forEach((orig, pos) => console.log(`   ${String.fromCharCode(97 + pos)}) ${q.options[orig]}`));
    let a;
    while (a === undefined) {
      const raw = (await rl.question('   your answer: ')).trim().toLowerCase();
      const pos = raw.charCodeAt(0) - 97;
      if (pos >= 0 && pos < order.length) a = order[pos];
    }
    answers.push(a);
    const correctLetter = String.fromCharCode(97 + order.indexOf(q.answer));
    console.log(a === q.answer ? `   ${OK} Correct. ${c.dim(q.explain)}\n` : `   ${FAIL} The answer is ${correctLetter}. ${c.dim(q.explain)}\n`);
  }
  rl.close();
  const r = grader.gradeQuiz(lesson, answers);
  console.log(c.bold(`Score: ${r.score}/${r.total} (${Math.round(r.pct * 100)}%) `) + (r.passed ? c.green('PASSED') : c.yellow('Try again to reach 80%')) + '\n');
}

function status() {
  const s = grader.summary();
  console.log(`\n${c.bold('Your progress')}\n`);
  for (const m of s) {
    const bar = '█'.repeat(m.done) + '░'.repeat(m.total - m.done);
    const quizTxt = m.hasQuiz ? (m.quiz ? `quiz ${Math.round(m.quiz.pct * 100)}%` : 'quiz -') : '';
    console.log(`  ${m.complete ? OK : ' '} ${m.id} ${m.title.padEnd(42)} ${bar.padEnd(10)} ${String(m.done).padStart(2)}/${m.total}  ${c.dim(quizTxt)}`);
  }
  const complete = s.filter((m) => m.complete).length;
  console.log(`\n  ${complete}/${s.length} modules complete\n`);
}

async function reset() {
  try {
    const r = await fetch(`${grader.API}/__trainer/reset`, { method: 'POST' });
    console.log((await r.json()).message);
  } catch {
    console.error('Practice API not running - start it with "npm start" or "npm run api".');
  }
}

async function token(user = 'editor') {
  const passwords = { reader: 'reader123', editor: 'editor123', admin: 'admin123' };
  if (!passwords[user]) return console.error('Usage: node trainer.js token reader|editor|admin');
  const r = await fetch(`${grader.API}/api/v1/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user, password: passwords[user] }),
  }).catch(() => null);
  if (!r) return console.error('Practice API not running - start it with "npm start" or "npm run api".');
  process.stdout.write((await r.json()).access_token + '\n');
}

function portFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer().once('error', () => resolve(false)).once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
}

function tryCmd(cmd) {
  try { return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n')[0]; } catch { return null; }
}

async function doctor() {
  console.log(`\n${c.bold('Course doctor')} - checking this PC\n`);
  let problems = 0;
  const row = (ok, label, detail, required = true) => {
    if (!ok && required) problems++;
    console.log(`  ${ok ? OK : required ? FAIL : c.yellow('!')} ${label.padEnd(28)} ${c.dim(detail)}`);
  };
  const major = Number(process.versions.node.split('.')[0]);
  row(major >= 20, 'Node.js 20 or newer', `found v${process.versions.node}${major < 20 ? ' - install the LTS from https://nodejs.org' : ''}`);
  const npmV = tryCmd('npm --version');
  row(!!npmV, 'npm', npmV ? `found ${npmV}` : 'comes with Node.js - reinstall Node');
  const curlV = tryCmd(process.platform === 'win32' ? 'curl.exe --version' : 'curl --version');
  row(!!curlV, 'curl', curlV ? curlV.split(' ').slice(0, 2).join(' ') : 'built into Windows 10+/macOS; on Linux: apt install curl');
  const gitV = tryCmd('git --version');
  row(!!gitV, 'Git (+ Git Bash on Windows)', gitV || 'optional but recommended: https://git-scm.com', false);
  const code = tryCmd('code --version');
  row(!!code, 'VS Code', code ? `found ${code}` : 'optional: any editor works; VS Code recommended', false);
  for (const [port, what] of [[3000, 'course app'], [4000, 'practice API'], [5000, 'your Tasks API'], [5050, 'your webhook receiver']]) {
    const free = await portFree(port);
    row(true, `Port ${port} (${what})`, free ? 'free' : 'in use - fine if the course is already running');
  }
  try {
    progress.save(progress.load());
    row(true, 'Can save progress', progress.FILE);
  } catch (e) {
    row(false, 'Can save progress', e.message);
  }
  console.log(problems ? c.red(`\n  ${problems} required item(s) missing - see lessons/00-setup.md\n`) : c.green('\n  All set! Run "npm start" to begin.\n'));
  process.exitCode = problems ? 1 : 0;
}

async function selftest() {
  if (!require('node:fs').existsSync(require('node:path').join(__dirname, 'solutions'))) {
    console.log(c.yellow('\n  No solutions/ folder found. Reference solutions are kept in a private repository for instructors.'));
    console.log(c.dim('  Clone it into this folder as solutions/ and run this again.\n'));
    process.exitCode = 1;
    return;
  }
  console.log(`\n${c.bold('Self-test: every code exercise against its reference solution')}\n`);
  let failed = 0;
  for (const id of Object.keys(missions).sort()) {
    const def = missions[id];
    if (!def.tests && !def.mutation) continue;
    const r = await grader.check(id, { solutions: true });
    for (const i of r.items) {
      if (!i.pass) failed++;
      console.log(`  ${i.pass ? OK : FAIL} ${id} ${i.title}`);
      if (!i.pass && i.output) console.log(c.dim(indent(trimOutput(i.output), 6)));
    }
  }
  console.log(failed ? c.red(`\n  ${failed} failure(s)\n`) : c.green('\n  All reference solutions pass.\n'));
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
