// Book Finder front end (provided). It only talks to YOUR backend at /app/*.
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GENRE_COLORS = { classic: '#a16207', 'sci-fi': '#2563eb', fantasy: '#7c3aed', mystery: '#0f766e', horror: '#b91c1c', 'non-fiction': '#475569' };
let state = { search: '', genre: '', page: 1 };

async function getJson(url, options) {
  const res = await fetch(url, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || `HTTP ${res.status}`), { status: res.status, body });
  return { body, cache: res.headers.get('x-cache') };
}

async function load() {
  $('#results').innerHTML = '<div class="skeleton"></div>'.repeat(6);
  $('#status').className = 'status';
  $('#status').textContent = 'Loading…';
  const qs = new URLSearchParams();
  if (state.search) qs.set('search', state.search);
  if (state.genre) qs.set('genre', state.genre);
  qs.set('page', state.page);
  const t0 = performance.now();
  try {
    const { body, cache } = await getJson(`/app/books?${qs}`);
    const ms = Math.round(performance.now() - t0);
    $('#status').textContent = `${body.total} book(s) · page ${body.page} of ${body.totalPages} · ${ms} ms${cache ? ` · cache ${cache}` : ''}`;
    $('#results').innerHTML = body.items.length ? body.items.map((b) => `
      <div class="card" data-id="${b.id}" style="--c:${GENRE_COLORS[b.genre] || '#0f766e'}">
        <span class="badge">${esc(b.genre)}</span> <span class="badge ${b.available ? 'in' : 'out'}">${b.available ? 'available' : 'on loan'}</span>
        <h3>${esc(b.title)}</h3><div class="author">${esc(b.author)} · ${esc(b.year)}</div></div>`).join('') : '<p>No books match. Try another search.</p>';
    document.querySelectorAll('.card').forEach((c) => { c.onclick = () => openDetail(c.dataset.id); });
    $('#pager').innerHTML = `<button ${body.page <= 1 ? 'disabled' : ''} id="prev">← Prev</button><button ${body.page >= body.totalPages ? 'disabled' : ''} id="next">Next →</button>`;
    $('#prev').onclick = () => { state.page--; load(); };
    $('#next').onclick = () => { state.page++; load(); };
  } catch (e) {
    $('#results').innerHTML = '';
    $('#pager').innerHTML = '';
    $('#status').className = 'status error';
    $('#status').textContent = `⚠️ ${e.message}${e.status === 501 ? ' - implement this endpoint in exercises/10-integration/server.js' : ''}`;
  }
}

async function openDetail(id) {
  const panel = $('#detail');
  panel.hidden = false;
  panel.innerHTML = '<div class="skeleton"></div>';
  try {
    const { body } = await getJson(`/app/books/${id}`);
    const b = body.book;
    const stars = body.averageRating ? '★'.repeat(Math.round(body.averageRating)) + '☆'.repeat(5 - Math.round(body.averageRating)) : '';
    panel.innerHTML = `<button class="close">✕</button><span class="badge">${esc(b.genre)}</span>
      <h2>${esc(b.title)}</h2><p>${esc(b.author)} · ${esc(b.year)}</p>
      <p><span class="stars">${stars}</span> ${body.averageRating ?? 'No ratings yet'} ${body.reviewCount ? `(${body.reviewCount} review${body.reviewCount > 1 ? 's' : ''})` : ''}</p>
      <h3>Reviews</h3>${body.reviews.map((r) => `<div class="review"><b>${esc(r.author)}</b> · ${'★'.repeat(r.rating)}<br>${esc(r.comment)}</div>`).join('') || '<p>Be the first to review!</p>'}
      <form class="form" id="reviewForm"><b>Write a review</b>
        <select name="rating"><option value="5">★★★★★</option><option value="4">★★★★</option><option value="3">★★★</option><option value="2">★★</option><option value="1">★</option></select>
        <textarea name="comment" placeholder="What did you think?"></textarea><button>Post review</button><div id="formMsg"></div></form>`;
    panel.querySelector('.close').onclick = () => { panel.hidden = true; };
    $('#reviewForm').onsubmit = async (ev) => {
      ev.preventDefault();
      const f = new FormData(ev.target);
      try {
        await getJson(`/app/books/${id}/reviews`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: Number(f.get('rating')), comment: f.get('comment') }) });
        openDetail(id);
      } catch (e) {
        $('#formMsg').textContent = `⚠️ ${e.message}`;
      }
    };
  } catch (e) {
    panel.innerHTML = `<button class="close">✕</button><p class="status error">⚠️ ${esc(e.message)}</p>`;
    panel.querySelector('.close').onclick = () => { panel.hidden = true; };
  }
}

$('#searchForm').onsubmit = (e) => { e.preventDefault(); state = { search: $('#search').value.trim(), genre: $('#genre').value, page: 1 }; load(); };
load();
