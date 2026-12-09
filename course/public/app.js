/* REST API Developer course app - vanilla JS, no build step, no dependencies. */
'use strict';

const API_BASE = 'http://localhost:4000';
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const main = $('#main');

const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

const state = {
  overview: null,
  endpoints: null,
  feed: [],
  apiUp: null,
  token: store.get('pg.token', ''),
  feedListeners: new Set(),
};

async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
async function postJSON(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  return r.json();
}

function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/* ------------------------------------------------------------------ theme */
const applyTheme = (t) => { document.documentElement.dataset.theme = t; store.set('theme', t); };
applyTheme(store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('#theme').onclick = () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

/* ------------------------------------------------------------------ overview / XP */
async function refreshOverview() {
  state.overview = await getJSON('/gui/overview');
  const o = state.overview;
  $('#rank').textContent = `🎖️ ${o.rank}`;
  const next = o.nextRank;
  $('#xp').textContent = next ? `${o.xp} XP · ${next[0] - o.xp} XP to ${next[1]}` : `${o.xp} XP · max rank!`;
  const prevMin = [0, 150, 400, 700, 1000, 1300, 1600].filter((x) => x <= o.xp).pop();
  $('#xpbar').style.width = next ? `${Math.round(((o.xp - prevMin) / (next[0] - prevMin)) * 100)}%` : '100%';
  return o;
}

/* ------------------------------------------------------------------ live feed (SSE) */
function startFeed() {
  const es = new EventSource('/gui/feed');
  es.addEventListener('status', (e) => setApiStatus(JSON.parse(e.data).up));
  es.onmessage = (e) => {
    const entry = JSON.parse(e.data);
    state.feed.push(entry);
    if (state.feed.length > 300) state.feed.shift();
    state.feedListeners.forEach((fn) => fn(entry));
  };
  es.onerror = () => setApiStatus(false);
}
function setApiStatus(up) {
  state.apiUp = up;
  $('#apidot').className = `dot ${up ? 'up' : 'down'}`;
  $('#apitext').textContent = up ? 'Practice API online' : 'Practice API offline';
}

/* ------------------------------------------------------------------ syntax highlighting */
const LANG = { bash: 'sh', sh: 'sh', shell: 'sh', powershell: 'sh', ps: 'sh', console: 'sh', js: 'js', javascript: 'js', json: 'json', http: 'http' };
const RULES = {
  json: [/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?\b)/g, (m) => m[1] ? (m[2] ? ['tk-key', m[1], m[2]] : ['tk-str', m[0]]) : m[3] ? ['tk-kw', m[0]] : ['tk-num', m[0]]],
  js: [/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|async|await|return|if|else|for|of|in|new|throw|try|catch|finally|class|extends|require|module|exports|import|from|export|default|while|break|continue|typeof|null|undefined|true|false|this)\b|\b(\d+)\b/g,
    (m) => m[1] ? ['tk-com', m[0]] : m[2] ? ['tk-str', m[0]] : m[3] ? ['tk-kw', m[0]] : ['tk-num', m[0]]],
  sh: [/(^|\s)(#[^\n]*)|('[^']*'|"(?:\\.|[^"\\])*")|((?:^|\s)--?[a-zA-Z][\w-]*)|(\$\w+|\$\{[^}]*\}|\$\([^)]*\))/gm,
    (m) => m[2] ? ['tk-com', m[0]] : m[3] ? ['tk-str', m[0]] : m[4] ? ['tk-flag', m[0]] : ['tk-kw', m[0]]],
  http: [/^((?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) |HTTP\/[\d.]+ \d{3})|^([\w-]+)(?=:)|("(?:\\.|[^"\\])*")/gm,
    (m) => m[1] ? ['tk-http', m[0]] : m[2] ? ['tk-key', m[0]] : ['tk-str', m[0]]],
};
function highlight(code, lang) {
  const rule = RULES[LANG[lang] || lang];
  if (!rule) return esc(code);
  const [re, classify] = rule;
  re.lastIndex = 0;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(code))) {
    if (m[0] === '') { re.lastIndex++; continue; }
    out += esc(code.slice(last, m.index));
    const [cls, text, rest] = classify(m);
    out += `<span class="${cls}">${esc(text)}</span>${rest ? esc(rest) : ''}`;
    last = m.index + m[0].length;
  }
  return out + esc(code.slice(last));
}
function prettyBody(text, type) {
  if (/json/.test(type || '') || /^\s*[{[]/.test(text)) {
    try { return highlight(JSON.stringify(JSON.parse(text), null, 2), 'json'); } catch { /* not JSON */ }
  }
  return esc(text);
}

/* ------------------------------------------------------------------ curl parsing (lesson -> playground) */
function shellWords(line) {
  const words = [];
  const re = /'([^']*)'|"((?:\\.|[^"\\])*)"|(\S+)/g;
  let m;
  while ((m = re.exec(line))) words.push(m[1] ?? (m[2] !== undefined ? m[2].replace(/\\(["\\$])/g, '$1') : m[3]));
  return words;
}
function parseCurl(code) {
  const joined = code.replace(/\\\r?\n/g, ' ').replace(/`\r?\n/g, ' ').replace(/\^\r?\n/g, ' ');
  const line = joined.split('\n').find((l) => /\bcurl(\.exe)?\s/.test(l) && /localhost:4000/.test(l));
  if (!line) return null;
  const words = shellWords(line.slice(line.search(/\bcurl/)));
  const req = { method: null, url: '', headers: [], body: '' };
  let head = false;
  for (let i = 1; i < words.length; i++) {
    const w = words[i];
    if (w === '-X' || w === '--request') req.method = words[++i];
    else if (w === '-H' || w === '--header') req.headers.push(words[++i]);
    else if (['-d', '--data', '--data-raw', '--data-binary'].includes(w)) req.body = words[++i];
    else if (w === '--json') { req.body = words[++i]; req.headers.push('Content-Type: application/json', 'Accept: application/json'); }
    else if (w === '-A' || w === '--user-agent') req.headers.push(`User-Agent: ${words[++i]}`);
    else if (w === '-I' || w === '--head') head = true;
    else if (/^(https?:\/\/)?localhost:4000/.test(w)) req.url = w.startsWith('http') ? w : `http://${w}`;
  }
  if (head) req.method = 'HEAD';
  if (!req.method) req.method = req.body ? 'POST' : 'GET';
  if (req.body && !req.headers.some((h) => /^content-type/i.test(h))) req.headers.push('Content-Type: application/x-www-form-urlencoded');
  const subst = (s) => s.replace(/\$\{?TOKEN\}?/g, state.token || '$TOKEN');
  req.headers = req.headers.map(subst);
  return req;
}

/* ------------------------------------------------------------------ router */
const routes = [
  [/^#?\/?$/, renderHome, 'home'],
  [/^#\/course$/, renderCourseMap, 'course'],
  [/^#\/module\/(\d\d)(?:\/(\w+))?$/, renderModule, null],
  [/^#\/playground$/, renderPlayground, 'playground'],
  [/^#\/endpoints$/, renderEndpoints, 'endpoints'],
  [/^#\/live$/, renderLive, 'live'],
  [/^#\/ref\/([\w-]+)$/, renderReference, null],
  [/^#\/certificate$/, renderCertificate, 'certificate'],
];
let cleanup = null;
async function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  const hash = location.hash || '#/';
  for (const [re, fn, nav] of routes) {
    const m = re.exec(hash);
    if (m) {
      const navKey = nav || (hash.startsWith('#/ref/') ? `ref-${m[1]}` : 'course');
      $$('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === navKey));
      main.innerHTML = '<div class="page"><p class="muted">Loading…</p></div>';
      try { await fn(...m.slice(1)); } catch (e) { main.innerHTML = `<div class="page"><div class="banner warn">⚠️ ${esc(e.message)}</div></div>`; }
      window.scrollTo(0, 0);
      return;
    }
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', route);

/* ------------------------------------------------------------------ dashboard */
function levelProgress(o, levelId) {
  const mods = o.modules.filter((m) => m.level === levelId);
  const done = mods.filter((m) => m.complete).length;
  return { mods, done, pct: mods.length ? Math.round((done / mods.length) * 100) : 0 };
}
function moduleRow(m) {
  const started = !m.complete && (m.visited || m.done > 0);
  const pct = m.total ? Math.round((m.done / m.total) * 100) : (m.complete ? 100 : 0);
  return `<a class="mod-row ${m.complete ? 'done' : started ? 'started' : ''}" href="#/module/${m.id}">
    <span class="mod-num">${m.complete ? '✓' : m.id}</span>
    <span>${esc(m.title)}<br><small class="muted">${esc(m.kind)} · ${m.minutes} min</small></span>
    <span class="meta">${m.total ? `<span class="mini"><i style="width:${pct}%"></i></span>` : ''}</span></a>`;
}
async function renderHome() {
  const o = await refreshOverview();
  const nextMod = o.modules.find((m) => !m.complete) || o.modules[o.modules.length - 1];
  const completeCount = o.modules.filter((m) => m.complete).length;
  const totalTasks = o.modules.reduce((a, m) => a + m.total, 0);
  const doneTasks = o.modules.reduce((a, m) => a + m.done, 0);
  const quizzesPassed = o.modules.filter((m) => m.quiz && m.quiz.pct >= 0.8).length;
  const hours = Math.round(o.modules.reduce((a, m) => a + m.minutes, 0) / 60);
  main.innerHTML = `<div class="page">
    <section class="hero">
      <svg class="hero-art" width="220" height="150" viewBox="0 0 220 150" aria-hidden="true">
        <rect x="6" y="30" width="70" height="90" rx="12" fill="rgba(255,255,255,.15)" stroke="rgba(255,255,255,.5)"/>
        <rect x="18" y="46" width="46" height="8" rx="4" fill="rgba(255,255,255,.6)"/><rect x="18" y="62" width="34" height="8" rx="4" fill="rgba(255,255,255,.4)"/>
        <text x="41" y="105" fill="white" font-size="12" text-anchor="middle" font-family="Segoe UI">client</text>
        <rect x="144" y="20" width="70" height="110" rx="12" fill="rgba(255,255,255,.15)" stroke="rgba(255,255,255,.5)"/>
        <circle cx="160" cy="40" r="4" fill="#86efac"/><rect x="156" y="56" width="46" height="6" rx="3" fill="rgba(255,255,255,.5)"/><rect x="156" y="70" width="46" height="6" rx="3" fill="rgba(255,255,255,.5)"/><rect x="156" y="84" width="46" height="6" rx="3" fill="rgba(255,255,255,.5)"/>
        <text x="179" y="118" fill="white" font-size="12" text-anchor="middle" font-family="Segoe UI">server</text>
        <path d="M80 60 H138" stroke="white" stroke-width="2" marker-end="url(#a)"/><text x="109" y="54" fill="white" font-size="10" text-anchor="middle" font-family="Consolas">GET /books</text>
        <path d="M140 92 H82" stroke="#86efac" stroke-width="2" marker-end="url(#b)"/><text x="111" y="108" fill="#bbf7d0" font-size="10" text-anchor="middle" font-family="Consolas">200 OK</text>
        <defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="white"/></marker><marker id="b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#86efac"/></marker></defs>
      </svg>
      ${o.learner ? `<h1>Welcome back, ${esc(o.learner)} 👋</h1>` : '<h1>Welcome to REST API Development</h1>'}
      <p>From your very first HTTP request to designing, securing and shipping production APIs. ${o.modules.length} modules · ~${hours} hours · everything runs on this PC.</p>
      ${o.learner ? '' : `<div style="display:flex;gap:8px;margin-bottom:14px;max-width:420px"><input id="learner" placeholder="Your name (for your certificate)" style="flex:1"><button class="btn secondary" id="saveName">Save</button></div>`}
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn" href="#/module/${nextMod.id}">${completeCount ? '▶ Continue' : '▶ Start the course'}: Module ${nextMod.id}</a>
        <a class="btn secondary" href="#/playground">🧪 Open the API Playground</a>
      </div>
    </section>
    <div class="grid g4" style="margin-top:18px">
      <div class="card stat"><b>${completeCount}/${o.modules.length}</b><span>modules complete</span></div>
      <div class="card stat"><b>${doneTasks}/${totalTasks}</b><span>missions & projects passed</span></div>
      <div class="card stat"><b>${quizzesPassed}</b><span>quizzes passed (80%+)</span></div>
      <div class="card stat"><b>${o.xp}</b><span>XP · ${esc(o.rank)}</span></div>
    </div>
    <h2>Your learning path</h2>
    <div class="grid g2">${o.levels.map((l) => {
      const lp = levelProgress(o, l.id);
      return `<div class="card level" style="--lvl:${l.color}">
        <div class="level-head"><div class="ring" style="--p:${lp.pct}" data-label="${lp.pct}%"></div>
        <div><h3>${l.badge} ${esc(l.name)}</h3><div class="muted" style="font-size:13.5px">${esc(l.blurb)}</div></div></div>
        ${lp.mods.map(moduleRow).join('')}</div>`;
    }).join('')}</div>
    <h2>How this course works</h2>
    <div class="grid g4">
      <div class="card"><b>📖 1. Learn</b><p class="muted">Read each lesson. Diagrams and examples come first, theory second.</p></div>
      <div class="card"><b>🧪 2. Do</b><p class="muted">Send real requests in the Playground or a terminal, or write code in the exercises folder.</p></div>
      <div class="card"><b>✅ 3. Check</b><p class="muted">Press <i>Check my work</i>. The grader inspects your requests and runs tests on your code.</p></div>
      <div class="card"><b>🧠 4. Quiz</b><p class="muted">Lock in the concepts. 80% passes. Earn XP, ranks and a certificate.</p></div>
    </div></div>`;
  const save = $('#saveName');
  if (save) save.onclick = async () => { await postJSON('/gui/profile', { learner: $('#learner').value.trim() }); renderHome(); };
}

/* ------------------------------------------------------------------ course map */
async function renderCourseMap() {
  const o = await refreshOverview();
  main.innerHTML = `<div class="page"><h1>Course map</h1>
    <p class="muted">${o.modules.length} modules across ${o.levels.length} levels. Each module lists what you will be able to do when you finish it.</p>
    ${o.levels.map((l) => `<h2 style="color:${l.color}">${l.badge} ${esc(l.name)}</h2><p class="muted">${esc(l.blurb)}</p>
      <div class="grid g2">${o.modules.filter((m) => m.level === l.id).map((m) => `
        <a href="#/module/${m.id}" class="card" style="text-decoration:none;color:inherit;border-left:5px solid ${m.complete ? 'var(--ok)' : l.color}">
          <div style="display:flex;justify-content:space-between;gap:10px"><b>Module ${m.id} · ${esc(m.title)}</b>${m.complete ? '<span class="pill s2">✓ done</span>' : ''}</div>
          <div class="muted" style="font-size:13px;margin:4px 0 8px">${esc(m.kind)} · ~${m.minutes} min${m.total ? ` · ${m.done}/${m.total} checks` : ''}</div>
          <ul style="margin:0;padding-left:18px;font-size:14px">${m.outcomes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </a>`).join('')}</div>`).join('')}
  </div>`;
}

/* ------------------------------------------------------------------ module page */
async function renderModule(id, tab = 'lesson') {
  const [l, o] = await Promise.all([getJSON(`/gui/lessons/${id}`), refreshOverview()]);
  const level = o.levels.find((x) => x.id === l.level);
  const passed = l.items.filter((i) => i.pass).length;
  main.innerHTML = `<div class="page">
    <div class="crumbs"><a href="#/course">Course map</a> › ${level.badge} ${esc(level.name)} › Module ${l.id}</div>
    <div class="mod-header"><div><h1>${esc(l.title)}</h1>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="chip">⏱️ ~${l.minutes} min</span><span class="chip">🧩 ${esc(l.kind)}</span>
      ${l.items.length ? `<span class="chip">✅ ${passed}/${l.items.length} checks</span>` : ''}
      ${l.quizResult ? `<span class="chip">🧠 quiz best ${Math.round(l.quizResult.pct * 100)}%</span>` : ''}</div></div></div>
    <div class="outcomes">${l.outcomes.map((x) => `<span class="chip">🎯 ${esc(x)}</span>`).join('')}</div>
    <div class="tabs">
      <button data-tab="lesson">📖 Lesson</button>
      ${l.items.length ? `<button data-tab="practice">🧪 Practice & check<span class="count">${passed}/${l.items.length}</span></button>` : ''}
      ${l.quiz.length ? `<button data-tab="quiz">🧠 Quiz<span class="count">${l.quiz.length}</span></button>` : ''}
    </div>
    <div id="tabbody"></div>
    <div class="pager">
      ${l.prev ? `<a href="#/module/${l.prev.id}"><div class="card"><small>← Previous</small>${l.prev.id} · ${esc(l.prev.title)}</div></a>` : '<span></span>'}
      ${l.next ? `<a href="#/module/${l.next.id}" style="text-align:right"><div class="card"><small>Next →</small>${l.next.id} · ${esc(l.next.title)}</div></a>` : '<span></span>'}
    </div></div>`;
  const show = (t) => {
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    const body = $('#tabbody');
    if (t === 'practice') renderPractice(body, l);
    else if (t === 'quiz') renderQuiz(body, l);
    else renderLesson(body, l);
    history.replaceState(null, '', `#/module/${id}${t === 'lesson' ? '' : '/' + t}`);
  };
  $$('.tabs button').forEach((b) => { b.onclick = () => show(b.dataset.tab); });
  show(['practice', 'quiz'].includes(tab) ? tab : 'lesson');
}

function renderLesson(el, l) {
  el.innerHTML = `<div class="lesson-wrap"><article class="lesson">${l.html}
    ${l.items.length || l.quiz.length ? `<div class="banner ok" style="margin-top:28px">🎉 Finished reading? Head to ${l.items.length ? '<a href="#" data-go="practice">Practice & check</a>' : ''}${l.items.length && l.quiz.length ? ' and then the ' : ''}${l.quiz.length ? '<a href="#" data-go="quiz">Quiz</a>' : ''}.</div>` : ''}
    </article><nav class="toc"><b>On this page</b>${l.toc.map((t) => `<a href="#" data-target="${t.id}">${esc(t.text)}</a>`).join('')}</nav></div>`;
  enhanceContent(el);
  $$('[data-go]', el).forEach((a) => { a.onclick = (e) => { e.preventDefault(); $(`.tabs [data-tab="${a.dataset.go}"]`).click(); }; });
}

function enhanceContent(el) {
  $$('.codeblock', el).forEach((cb) => {
    const code = $('code', cb);
    const raw = code.textContent;
    code.innerHTML = highlight(raw, cb.dataset.lang);
    $('.btn-copy', cb).onclick = () => { navigator.clipboard.writeText(raw); toast('Copied to clipboard'); };
    const run = $('.btn-run', cb);
    if (run) run.onclick = () => {
      const req = parseCurl(raw);
      if (!req) return toast('Could not read that curl command');
      store.set('pg.pending', req);
      location.hash = '#/playground';
    };
  });
  $$('.toc a', el).forEach((a) => { a.onclick = (e) => { e.preventDefault(); document.getElementById(a.dataset.target)?.scrollIntoView({ behavior: 'smooth' }); }; });
}

function renderPractice(el, l) {
  const hasMissions = l.items.some((i) => i.kind === 'mission');
  const hasCode = l.items.some((i) => i.kind !== 'mission');
  el.innerHTML = `<div style="margin-top:18px">
    ${hasMissions ? `<div class="banner ok">🧪 <div><b>Missions</b> are graded from the requests the practice API received from you, sent from the Playground, curl or your own code. Complete them in any order, then press <b>Check my work</b>.</div></div>` : ''}
    ${hasCode ? `<div class="banner ok">💻 <div><b>Code projects</b> are graded by automated tests. Edit the files named in the lesson in your editor, save them, then press <b>Check my work</b>. You can also run <code>npm run check -- ${l.id}</code> in a terminal.</div></div>` : ''}
    <div class="checkbar"><button class="btn" id="check">✅ Check my work</button>
      ${hasMissions ? '<a class="btn secondary" href="#/playground">🧪 Open Playground</a><button class="btn secondary" id="resetApi" title="Restore the original books and clear the request log">↺ Reset practice data</button>' : ''}
      <span class="muted" id="checkmsg"></span></div>
    <div id="tasks">${l.items.map(taskHtml).join('')}</div>
    ${hasMissions ? `<h3>Your latest requests</h3><div class="card" style="padding:0" id="mini-feed"></div>` : ''}
  </div>`;
  $('#check').onclick = async () => {
    const btn = $('#check');
    btn.disabled = true;
    btn.textContent = hasCode ? '⏳ Running tests…' : '⏳ Checking…';
    const before = l.items.filter((i) => i.pass).length;
    try {
      const r = await postJSON(`/gui/check/${l.id}`);
      const map = Object.fromEntries(r.items.map((i) => [i.id, i]));
      l.items = l.items.map((i) => map[i.id] ? { ...i, ...map[i.id], pass: map[i.id].pass || i.pass, failedNow: !map[i.id].pass } : i);
      $('#tasks').innerHTML = l.items.map(taskHtml).join('');
      const now = l.items.filter((i) => i.pass).length;
      $('#checkmsg').innerHTML = r.apiDown ? '⚠️ Practice API is offline. Start the course with <code>npm start</code>.' : `${now}/${l.items.length} complete`;
      if (now > before) { toast(`+${now - before} passed! 🎉`); refreshOverview(); }
      if (now === l.items.length && before < now) confetti();
      const count = $('.tabs [data-tab="practice"] .count');
      if (count) count.textContent = `${now}/${l.items.length}`;
    } finally {
      btn.disabled = false;
      btn.textContent = '✅ Check my work';
    }
  };
  const reset = $('#resetApi');
  if (reset) reset.onclick = async () => {
    if (!confirm('Reset the practice API? Books go back to the original 24 and the request log is cleared. Completed checks stay completed.')) return;
    const r = await postJSON('/gui/reset-practice-api');
    toast(r.message);
    $('#mini-feed').innerHTML = '';
  };
  if (hasMissions) {
    const box = $('#mini-feed');
    const draw = () => {
      const recent = state.feed.slice(-8).reverse();
      box.innerHTML = recent.length ? recent.map(liveRowHtml).join('') : '<div class="empty">No requests yet. Send one from the Playground or a terminal and it will appear here instantly.</div>';
    };
    draw();
    state.feedListeners.add(draw);
    cleanup = () => state.feedListeners.delete(draw);
  }
}

function taskHtml(i) {
  const kinds = { mission: '🎯 Mission', tests: '💻 Code project', mutation: '🧬 Test-the-tests' };
  return `<div class="task ${i.pass ? 'pass' : i.failedNow ? 'fail' : ''}">
    <div class="state">${i.pass ? '✓' : i.failedNow ? '✗' : ''}</div>
    <div style="min-width:0;flex:1"><div class="kind">${kinds[i.kind]} · ${esc(i.id)}</div><div><b>${esc(i.title)}</b></div>
    ${i.file ? `<div class="hint">📄 ${esc(i.file)}</div>` : ''}
    ${!i.pass && i.hint ? `<div class="hint">💡 ${esc(i.hint)}</div>` : ''}
    ${!i.pass && i.output ? `<details><summary class="muted" style="cursor:pointer">Show test output</summary><div class="console">${esc(i.output)}</div></details>` : ''}
    </div></div>`;
}

function renderQuiz(el, l) {
  const answers = new Array(l.quiz.length).fill(null);
  el.innerHTML = `<div style="margin-top:18px">
    <div class="banner ok">🧠 ${l.quiz.length} questions · pass mark 80% · retake as often as you like. Your best score counts.</div>
    ${l.quiz.map((q, qi) => `<div class="card q" data-q="${qi}"><h4>${qi + 1}. ${esc(q.q)}</h4>
      ${q.options.map((o, oi) => `<div class="opt" data-o="${o.i}"><span class="letter">${String.fromCharCode(65 + oi)}</span><span>${esc(o.text)}</span></div>`).join('')}
      <div class="explain" hidden></div></div>`).join('')}
    <div class="checkbar"><button class="btn" id="submitQuiz">Submit answers</button><span class="muted" id="quizmsg"></span></div>
    <div id="quizresult"></div></div>`;
  $$('.q', el).forEach((qEl) => {
    $$('.opt', qEl).forEach((o) => {
      o.onclick = () => {
        if (qEl.dataset.locked) return;
        $$('.opt', qEl).forEach((x) => x.classList.remove('sel'));
        o.classList.add('sel');
        answers[Number(qEl.dataset.q)] = Number(o.dataset.o);
      };
    });
  });
  $('#submitQuiz').onclick = async () => {
    if (answers.includes(null)) return ($('#quizmsg').textContent = `Answer all questions first (${answers.filter((a) => a === null).length} left).`);
    const r = await postJSON(`/gui/quiz/${l.id}`, { answers });
    $$('.q', el).forEach((qEl, qi) => {
      qEl.dataset.locked = '1';
      const res = r.results[qi];
      $$('.opt', qEl).forEach((o) => {
        const original = Number(o.dataset.o);
        if (original === res.answer) o.classList.add('right');
        else if (original === answers[qi]) o.classList.add('wrong');
      });
      const ex = $('.explain', qEl);
      ex.hidden = false;
      ex.innerHTML = `${res.correct ? '✅' : '❌'} ${esc(res.explain)}`;
    });
    $('#quizresult').innerHTML = `<div class="card" style="text-align:center"><div class="score">${r.score}/${r.total}</div>
      <p>${r.passed ? '🎉 Passed! Concepts locked in.' : 'Not quite 80% yet. Review the explanations above, then try again.'}</p>
      <button class="btn secondary" id="retake">↺ Retake quiz</button></div>`;
    $('#retake').onclick = () => renderQuiz(el, l);
    $('#submitQuiz').disabled = true;
    if (r.passed) confetti();
    refreshOverview();
    $('#quizresult').scrollIntoView({ behavior: 'smooth' });
  };
}

/* ------------------------------------------------------------------ playground */
const STATUS_TEXT = {
  200: 'OK - the request succeeded.', 201: 'Created - a new resource was created; see the Location header.', 202: 'Accepted - work was queued and will finish later.',
  204: 'No Content - success, deliberately no body.', 304: 'Not Modified - your cached copy (ETag) is still current.',
  400: 'Bad Request - the request itself is malformed (bad JSON or bad parameter).', 401: 'Unauthorized - authenticate first (missing, invalid or expired token).',
  403: 'Forbidden - authenticated, but you are not allowed to do this.', 404: 'Not Found - no resource at this URL.', 405: 'Method Not Allowed - check the Allow header.',
  406: 'Not Acceptable - the server cannot produce the format in your Accept header.', 409: 'Conflict - clashes with the current state (e.g. duplicate).',
  412: 'Precondition Failed - your If-Match ETag is stale; someone changed the resource.', 415: 'Unsupported Media Type - set Content-Type: application/json.',
  422: 'Unprocessable Content - valid JSON, but the field values failed validation.', 429: 'Too Many Requests - slow down; see Retry-After.',
  500: 'Internal Server Error - the server failed.', 502: 'Bad Gateway - an upstream server failed.', 503: 'Service Unavailable - temporary; retry after Retry-After.',
};
const HEADER_TEXT = {
  'content-type': 'Format of the body that came back.', location: 'URL of the resource that was just created (or of the job to poll).',
  etag: 'Version fingerprint of this representation. Send it back in If-None-Match (caching) or If-Match (safe updates).',
  link: 'Links to related pages (next, prev, first, last) or a successor version.', 'x-total-count': 'Total number of items across all pages.',
  'retry-after': 'Seconds to wait before trying again.', 'www-authenticate': 'How to authenticate: here, a Bearer token.', allow: 'The methods this resource supports.',
  'x-ratelimit-limit': 'Requests allowed per window.', 'x-ratelimit-remaining': 'Requests left in this window.', 'x-ratelimit-reset': 'Seconds until the window resets.',
  'x-request-id': 'Unique ID of this request: quote it in bug reports.', 'cache-control': 'Caching rules for this response.', deprecation: 'This endpoint is deprecated.',
  sunset: 'Date after which this endpoint may stop working.', 'idempotent-replayed': 'This is a stored replay of an earlier request with the same Idempotency-Key.',
  'last-modified': 'When the resource last changed.',
};

function renderPlayground() {
  const pending = store.get('pg.pending', null);
  if (pending) store.set('pg.pending', null);
  const saved = store.get('pg.req', { method: 'GET', url: `${API_BASE}/api/v1/books?limit=3`, headers: 'Accept: application/json', body: '' });
  const req = pending ? { method: pending.method, url: pending.url, headers: pending.headers.join('\n'), body: pending.body } : saved;
  const historyList = store.get('pg.history', []);
  main.innerHTML = `<div class="page"><h1>🧪 API Playground</h1>
    <p class="muted">Build any HTTP request, send it to the practice API and inspect every part of the response. Requests you send here count towards your missions.</p>
    ${pending ? '<div class="banner ok">▶ Loaded from the lesson. Check it over, then press Send.</div>' : ''}
    <div class="pg">
      <div class="card">
        <div class="reqline"><select id="pgMethod">${['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((m) => `<option ${m === req.method ? 'selected' : ''}>${m}</option>`).join('')}</select>
          <input id="pgUrl" value="${esc(req.url)}" spellcheck="false"><button class="btn" id="pgSend">Send ➤</button></div>
        <div class="subtabs" id="reqTabs"><button data-t="headers" class="active">Headers</button><button data-t="body">Body</button><button data-t="auth">🔑 Auth helper</button><button data-t="presets">Presets</button></div>
        <div class="kv" data-panel="headers"><textarea id="pgHeaders" spellcheck="false" placeholder="One per line, e.g.&#10;Accept: application/json&#10;Authorization: Bearer tok_...">${esc(req.headers)}</textarea>
          <div class="muted" style="font-size:12.5px">One header per line: <code>Name: value</code>. Browsers refuse to set a few headers (like User-Agent); use curl for those.</div></div>
        <div class="kv" data-panel="body" hidden><textarea id="pgBody" spellcheck="false" placeholder='{"title": "..."}'>${esc(req.body)}</textarea>
          <div class="toolrow"><button class="btn small secondary" id="fmtBody">Format JSON</button><button class="btn small secondary" id="addCt">Add Content-Type: application/json</button></div></div>
        <div data-panel="auth" hidden><p class="muted" style="margin-top:0">Log in as a training user. The token is added as <code>Authorization: Bearer …</code> and also replaces <code>$TOKEN</code> in commands you load from lessons.</p>
          <div class="toolrow"><button class="btn small" data-user="reader">reader</button><button class="btn small" data-user="editor">editor</button><button class="btn small" data-user="admin">admin</button><button class="btn small secondary" id="clearAuth">Remove Authorization</button></div>
          <div class="explainer" id="tokenInfo">${state.token ? `Current token: <code>${esc(state.token.slice(0, 14))}…</code>` : 'No token yet.'}</div></div>
        <div data-panel="presets" hidden><div class="history" id="presets"></div></div>
        <div class="toolrow"><button class="btn small secondary" id="copyCurl">Copy as curl</button><button class="btn small secondary" id="copyPs">Copy as PowerShell</button><button class="btn small secondary" id="copyFetch">Copy as JavaScript</button></div>
        <h3 style="font-size:15px">History</h3><div class="history" id="pgHistory"></div>
      </div>
      <div class="card" id="pgResp"><div class="empty">📭 Response will appear here.<br><small>Tip: press <kbd>Ctrl</kbd>+<kbd>Enter</kbd> to send.</small></div></div>
    </div></div>`;
  const read = () => ({ method: $('#pgMethod').value, url: $('#pgUrl').value.trim(), headers: $('#pgHeaders').value, body: $('#pgBody').value });
  const persist = () => store.set('pg.req', read());
  ['#pgMethod', '#pgUrl', '#pgHeaders', '#pgBody'].forEach((s) => $(s).addEventListener('input', persist));
  $$('#reqTabs button').forEach((b) => { b.onclick = () => {
    $$('#reqTabs button').forEach((x) => x.classList.toggle('active', x === b));
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.t; });
  }; });
  const setHeader = (name, value) => {
    const lines = $('#pgHeaders').value.split('\n').filter((l) => l.trim() && !l.toLowerCase().startsWith(name.toLowerCase() + ':'));
    if (value !== null) lines.push(`${name}: ${value}`);
    $('#pgHeaders').value = lines.join('\n');
    persist();
  };
  $('#fmtBody').onclick = () => { try { $('#pgBody').value = JSON.stringify(JSON.parse($('#pgBody').value), null, 2); persist(); } catch (e) { toast('Not valid JSON: ' + e.message); } };
  $('#addCt').onclick = () => setHeader('Content-Type', 'application/json');
  $('#clearAuth').onclick = () => setHeader('Authorization', null);
  $$('[data-user]').forEach((b) => { b.onclick = async () => {
    const pw = { reader: 'reader123', editor: 'editor123', admin: 'admin123' }[b.dataset.user];
    try {
      const r = await fetch(`${API_BASE}/api/v1/auth/token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: b.dataset.user, password: pw }) });
      const j = await r.json();
      state.token = j.access_token;
      store.set('pg.token', state.token);
      setHeader('Authorization', `Bearer ${state.token}`);
      $('#tokenInfo').innerHTML = `Logged in as <b>${b.dataset.user}</b> (role ${esc(j.role)}). Token <code>${esc(state.token.slice(0, 14))}…</code> expires in ${j.expires_in}s. It was sent with <code>POST /api/v1/auth/token</code>.`;
      toast(`Token added for ${b.dataset.user}`);
    } catch { toast('Practice API is offline'); }
  }; });
  const loadReq = (r) => {
    $('#pgMethod').value = r.method; $('#pgUrl').value = r.url; $('#pgHeaders').value = r.headers; $('#pgBody').value = r.body; persist();
  };
  getEndpoints().then((eps) => {
    $('#presets').innerHTML = eps.map((e, i) => `<a data-i="${i}"><span class="method m-${e.method}">${e.method}</span>${esc(e.example || e.path)}</a>`).join('');
    $$('#presets a').forEach((a) => { a.onclick = () => loadReq(presetFor(eps[Number(a.dataset.i)])); });
  });
  const drawHistory = () => {
    const h = store.get('pg.history', []);
    $('#pgHistory').innerHTML = h.length ? h.map((x, i) => `<a data-i="${i}"><span class="pill s${String(x.status)[0] || 0}">${x.status || 'ERR'}</span><span class="method m-${x.method}">${x.method}</span>${esc(x.url.replace(API_BASE, ''))}</a>`).join('') : '<div class="muted" style="font-size:13px">Nothing sent yet.</div>';
    $$('#pgHistory a').forEach((a) => { a.onclick = () => loadReq(store.get('pg.history', [])[Number(a.dataset.i)]); });
  };
  drawHistory();
  $('#copyCurl').onclick = () => { navigator.clipboard.writeText(toCurl(read())); toast('curl command copied'); };
  $('#copyPs').onclick = () => { navigator.clipboard.writeText(toPowerShell(read())); toast('PowerShell command copied'); };
  $('#copyFetch').onclick = () => { navigator.clipboard.writeText(toFetch(read())); toast('JavaScript copied'); };
  const send = async () => {
    const r = read();
    persist();
    const headers = {};
    for (const line of r.headers.split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    const out = $('#pgResp');
    out.innerHTML = '<div class="empty">⏳ Sending…</div>';
    const t0 = performance.now();
    let res;
    try {
      res = await fetch(r.url, { method: r.method, headers, body: ['GET', 'HEAD'].includes(r.method) || !r.body ? undefined : r.body, cache: 'no-store' });
    } catch (e) {
      out.innerHTML = `<div class="banner warn">⚠️ <div><b>The request never reached a server.</b><br>${esc(e.message)}<br><small>Is the practice API running? Is the URL right? (Network failures have no status code. That is different from a 4xx/5xx answer.)</small></div></div>`;
      historyList.unshift({ ...r, status: 0 });
      store.set('pg.history', historyList.slice(0, 25));
      return drawHistory();
    }
    const ms = Math.round(performance.now() - t0);
    const text = await res.text();
    const hdrs = [...res.headers.entries()];
    const ctype = res.headers.get('content-type') || '';
    const cls = `s${String(res.status)[0]}`;
    out.innerHTML = `<div class="resp-head"><span class="pill ${cls}">${res.status} ${esc(res.statusText)}</span><span class="chip">⏱️ ${ms} ms</span><span class="chip">📦 ${new Blob([text]).size} bytes</span>${ctype ? `<span class="chip">${esc(ctype.split(';')[0])}</span>` : ''}</div>
      <div class="explainer"><b>What this means:</b> ${esc(STATUS_TEXT[res.status] || 'See the status code table in the cheat sheet.')}</div>
      <div class="subtabs" id="resTabs"><button data-t="rbody" class="active">Body</button><button data-t="rheaders">Headers (${hdrs.length})</button><button data-t="rexplain">Explain headers</button></div>
      <pre class="resp-body" data-rpanel="rbody">${text ? prettyBody(text, ctype) : '<span class="tk-com">(empty body)</span>'}</pre>
      <div data-rpanel="rheaders" hidden><table class="hdrs">${hdrs.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></div>
      <div data-rpanel="rexplain" hidden>${hdrs.filter(([k]) => HEADER_TEXT[k]).map(([k, v]) => `<div class="card" style="padding:10px 14px;margin-bottom:8px"><code>${esc(k)}: ${esc(v)}</code><div class="muted" style="font-size:13.5px">${esc(HEADER_TEXT[k])}</div></div>`).join('') || '<p class="muted">No notable headers on this response.</p>'}</div>`;
    $$('#resTabs button').forEach((b) => { b.onclick = () => {
      $$('#resTabs button').forEach((x) => x.classList.toggle('active', x === b));
      $$('[data-rpanel]').forEach((p) => { p.hidden = p.dataset.rpanel !== b.dataset.t; });
    }; });
    const loc = res.headers.get('location');
    if (loc) out.insertAdjacentHTML('beforeend', `<div class="toolrow"><button class="btn small secondary" id="followLoc">➜ GET ${esc(loc)}</button></div>`);
    if (loc) $('#followLoc').onclick = () => { loadReq({ method: 'GET', url: API_BASE + loc, headers: read().headers, body: '' }); send(); };
    const etag = res.headers.get('etag');
    if (etag) out.insertAdjacentHTML('beforeend', `<div class="toolrow"><button class="btn small secondary" id="useInm">Add If-None-Match: ${esc(etag)}</button><button class="btn small secondary" id="useIm">Add If-Match: ${esc(etag)}</button></div>`);
    if (etag) { $('#useInm').onclick = () => setHeader('If-None-Match', etag); $('#useIm').onclick = () => setHeader('If-Match', etag); }
    historyList.unshift({ ...r, status: res.status });
    store.set('pg.history', historyList.slice(0, 25));
    drawHistory();
  };
  $('#pgSend').onclick = send;
  document.onkeydown = (e) => { if (e.ctrlKey && e.key === 'Enter' && $('#pgSend')) send(); };
  cleanup = () => { document.onkeydown = null; };
}

function presetFor(e) {
  const path = (e.example || e.path).replace('{id}', '3').replace('{reviewId}', '1').replace('{jobId}', 'job_1');
  const needsAuth = !/None/.test(e.auth || 'None');
  const method = e.method === 'ANY' ? 'GET' : e.method;
  const headers = ['Accept: application/json'];
  if (e.body) headers.push('Content-Type: application/json');
  if (needsAuth) headers.push(`Authorization: Bearer ${state.token || '<click the Auth helper tab first>'}`);
  return { method, url: API_BASE + path, headers: headers.join('\n'), body: e.body || '' };
}

const headerPairs = (r) => r.headers.split('\n').map((l) => l.trim()).filter((l) => l.includes(':'));
function toCurl(r) {
  const parts = [`curl -i -X ${r.method} "${r.url}"`];
  headerPairs(r).forEach((h) => parts.push(`  -H "${h.replace(/"/g, '\\"')}"`));
  if (r.body && !['GET', 'HEAD'].includes(r.method)) parts.push(`  -d '${r.body.replace(/\n\s*/g, ' ').replace(/'/g, "'\\''")}'`);
  return parts.join(' \\\n');
}
function toPowerShell(r) {
  const hs = headerPairs(r).filter((h) => !/^content-type/i.test(h)).map((h) => { const i = h.indexOf(':'); return `'${h.slice(0, i).trim()}' = '${h.slice(i + 1).trim().replace(/'/g, "''")}'`; });
  const ct = headerPairs(r).find((h) => /^content-type/i.test(h));
  let s = `Invoke-RestMethod -Method ${r.method} -Uri '${r.url}'`;
  if (hs.length) s += ` \`\n  -Headers @{ ${hs.join('; ')} }`;
  if (ct) s += ` \`\n  -ContentType '${ct.split(':').slice(1).join(':').trim()}'`;
  if (r.body && !['GET', 'HEAD'].includes(r.method)) s += ` \`\n  -Body '${r.body.replace(/\n\s*/g, ' ').replace(/'/g, "''")}'`;
  return s;
}
function toFetch(r) {
  const headers = Object.fromEntries(headerPairs(r).map((h) => { const i = h.indexOf(':'); return [h.slice(0, i).trim(), h.slice(i + 1).trim()]; }));
  const opts = { method: r.method, headers };
  let s = `const res = await fetch('${r.url}', ${JSON.stringify(opts, null, 2)}`;
  if (r.body && !['GET', 'HEAD'].includes(r.method)) s = s.replace(/\n}$/, `,\n  "body": JSON.stringify(${r.body.replace(/\n\s*/g, ' ')})\n}`);
  return `${s});\nconsole.log(res.status, await res.text());`;
}

/* ------------------------------------------------------------------ endpoint explorer */
async function getEndpoints() {
  if (!state.endpoints) state.endpoints = await getJSON('/gui/endpoints');
  return state.endpoints;
}
async function renderEndpoints() {
  const eps = await getEndpoints();
  const groups = [...new Set(eps.map((e) => e.group))];
  main.innerHTML = `<div class="page"><h1>📚 Endpoint Explorer</h1>
    <p class="muted">Every endpoint of the Bookshelf Practice API. An <b>endpoint</b> is one <b>method</b> plus one <b>path template</b>. Click a row for parameters, an example body and responses, then press <i>Try it</i>.</p>
    <div class="toolrow" style="margin-bottom:14px"><input id="epFilter" placeholder="Filter, e.g. books, POST, webhooks" style="flex:1;max-width:420px"></div>
    ${groups.map((g) => `<h2>${esc(g)}</h2><div class="card" style="padding:0">${eps.map((e, i) => e.group !== g ? '' : `
      <div class="ep" data-i="${i}" data-search="${esc((e.method + ' ' + e.path + ' ' + e.summary + ' ' + g).toLowerCase())}">
        <span class="method m-${e.method}">${e.method}</span>
        <div style="min-width:0"><code>${esc(e.path).replace(/\{(\w+)\}/g, '<span style="color:var(--brand)">{$1}</span>')}</code><div class="sum">${esc(e.summary)}</div><div class="auth">🔑 ${esc(e.auth)}</div></div>
        <button class="btn small secondary" data-try="${i}">Try it ➤</button>
        <div class="ep-detail">
          ${e.params ? `<b>Parameters</b><table>${e.params.map((p) => `<tr><td><span class="pill s0">${p.in}</span></td><td><code>${esc(p.name)}</code></td><td>${esc(p.desc)}</td></tr>`).join('')}</table>` : ''}
          ${e.body ? `<b>Example request body</b><pre>${highlight(e.body, 'json')}</pre>` : ''}
          ${e.responses ? `<b>Responses:</b> ${esc(e.responses)}` : ''}
          <div class="muted" style="margin-top:6px">Full URL: <code>${API_BASE}${esc(e.example || e.path)}</code></div>
        </div></div>`).join('')}</div>`).join('')}</div>`;
  $$('.ep').forEach((row) => { row.onclick = (ev) => { if (!ev.target.closest('[data-try]')) row.classList.toggle('open'); }; });
  $$('[data-try]').forEach((b) => { b.onclick = () => {
    const r = presetFor(eps[Number(b.dataset.try)]);
    store.set('pg.pending', { ...r, headers: r.headers.split('\n') });
    location.hash = '#/playground';
  }; });
  $('#epFilter').oninput = (e) => {
    const q = e.target.value.toLowerCase();
    $$('.ep').forEach((row) => { row.style.display = row.dataset.search.includes(q) ? '' : 'none'; });
  };
}

/* ------------------------------------------------------------------ live requests */
function liveRowHtml(e) {
  const t = new Date(e.time).toLocaleTimeString();
  const q = Object.keys(e.query || {}).length ? '?' + new URLSearchParams(e.query) : '';
  return `<div class="live-row" data-seq="${e.seq}"><span class="muted">${t}</span><span class="method m-${e.method}">${e.method}</span>
    <code>${esc(e.path + q)}</code><span class="pill s${String(e.status)[0]}">${e.status}</span><span class="muted" style="font-size:12px">${e.user ? '👤 ' + esc(e.user) : ''}${e.headers && e.headers['access-control-request-method'] ? '<span title="Sent automatically by the browser before a cross-origin request (CORS, module 6)">🛫 CORS preflight</span>' : ''}</span></div>`;
}
function renderLive() {
  main.innerHTML = `<div class="page"><h1>📡 Live requests</h1>
    <p class="muted">Every request the practice API receives appears here in real time, whether it comes from the Playground, curl, Postman or your own code. Click a row to see what the server saw. This is the same data the grader uses.</p>
    <div class="card" style="padding:0" id="live"></div></div>`;
  const box = $('#live');
  const draw = () => {
    const rows = state.feed.slice().reverse();
    box.innerHTML = rows.length ? rows.map(liveRowHtml).join('') : `<div class="empty">Waiting for requests…<br><br>Try in a terminal:<br><code>curl http://localhost:4000/api/v1/books/1</code></div>`;
    $$('.live-row', box).forEach((row) => { row.onclick = () => {
      const next = row.nextElementSibling;
      if (next && next.classList.contains('live-detail')) return next.remove();
      const e = state.feed.find((x) => String(x.seq) === row.dataset.seq);
      row.insertAdjacentHTML('afterend', `<div class="live-detail"><b>Request headers the server received</b>
        <table class="hdrs">${Object.entries(e.headers).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
        ${e.body !== undefined ? `<b>Body</b><pre class="resp-body" style="min-height:0">${prettyBody(typeof e.body === 'string' ? e.body : JSON.stringify(e.body), 'json')}</pre>` : ''}
        <div class="muted" style="font-size:12.5px">Response: ${e.status} · ${esc(e.responseType || 'no body')}</div></div>`);
    }; });
  };
  draw();
  state.feedListeners.add(draw);
  cleanup = () => state.feedListeners.delete(draw);
}

/* ------------------------------------------------------------------ reference pages */
async function renderReference(name) {
  const r = await getJSON(`/gui/reference/${name}`);
  main.innerHTML = `<div class="page"><div class="lesson-wrap"><article class="lesson" style="padding-top:28px">${r.html.replace(/<h1/, '<h1 style="display:block"')}</article>
    <nav class="toc"><b>On this page</b>${r.toc.map((t) => `<a href="#" data-target="${t.id}">${esc(t.text)}</a>`).join('')}</nav></div></div>`;
  enhanceContent(main);
}

/* ------------------------------------------------------------------ certificate */
async function renderCertificate() {
  const o = await refreshOverview();
  const required = o.modules.filter((m) => m.id !== '00');
  const remaining = required.filter((m) => !m.complete);
  const done = remaining.length === 0;
  const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  main.innerHTML = `<div class="page">
    ${done ? '' : `<div class="banner warn noprint">🔒 <div><b>${remaining.length} module(s) to go.</b> Complete every module's checks and pass its quiz (80%) to unlock your certificate.<br>
      ${remaining.map((m) => `<a href="#/module/${m.id}">${m.id} ${esc(m.title)}</a>`).join(' · ')}</div></div>`}
    <div class="cert" style="${done ? '' : 'opacity:.45;filter:grayscale(1)'}">
      <div style="letter-spacing:.3em;font-size:13px;color:var(--ink-2)">CERTIFICATE OF COMPLETION</div>
      <h1>REST API Development</h1><div style="font-size:18px;color:var(--ink-2)">From Beginner to Expert</div>
      <p style="margin-top:26px">This certifies that</p>
      <div class="name">${esc(o.learner || 'Your Name')}</div>
      <p style="max-width:640px;margin:10px auto">has completed ${required.length} hands-on modules covering HTTP, endpoints, resource design, authentication, API clients and integration,
      building, validating, securing and testing REST APIs, caching and concurrency, OpenAPI, versioning, async operations and webhooks, production readiness,
      and a capstone Library Lending API that passed every acceptance test.</p>
      <p><b>Final rank:</b> ${esc(o.rank)} · <b>${o.xp} XP</b></p>
      <div class="seal">REST<br>EXPERT</div>
      <p style="margin-top:20px;color:var(--ink-2)">${date}</p>
    </div>
    ${done ? '<div class="toolrow noprint" style="justify-content:center;margin-top:16px"><button class="btn" onclick="window.print()">🖨️ Print / save as PDF</button></div>' : ''}
    ${!o.learner ? '<p class="muted noprint" style="text-align:center">Add your name on the <a href="#/">Dashboard</a>.</p>' : ''}
  </div>`;
  if (done) confetti();
}

/* ------------------------------------------------------------------ confetti */
function confetti() {
  const c = $('#confetti');
  const ctx = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const colors = ['#4f46e5', '#7c3aed', '#16a34a', '#f59e0b', '#ef4444', '#0ea5e9'];
  const parts = Array.from({ length: 160 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 300, y: innerHeight / 3, vx: (Math.random() - 0.5) * 14, vy: Math.random() * -12 - 4,
    r: Math.random() * 6 + 4, c: colors[Math.floor(Math.random() * colors.length)], a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3,
  }));
  let frames = 0;
  (function tick() {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of parts) {
      p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
    }
    if (++frames < 150) requestAnimationFrame(tick); else ctx.clearRect(0, 0, c.width, c.height);
  })();
}

/* ------------------------------------------------------------------ boot */
startFeed();
refreshOverview().catch(() => {});
route();
