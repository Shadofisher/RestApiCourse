'use strict';
// Tiny SVG diagram toolkit used by build.js. No dependencies.

const C = {
  ink: '#0f172a', muted: '#64748b', line: '#cbd5e1', bg: '#ffffff', soft: '#f8fafc',
  blue: '#2563eb', blueSoft: '#dbeafe', purple: '#7c3aed', purpleSoft: '#ede9fe',
  green: '#16a34a', greenSoft: '#dcfce7', orange: '#d97706', orangeSoft: '#fef3c7',
  red: '#dc2626', redSoft: '#fee2e2', teal: '#0d9488', tealSoft: '#ccfbf1',
  slate: '#475569', slateSoft: '#f1f5f9', pink: '#db2777', pinkSoft: '#fce7f3', yellow: '#fef9c3',
};
const SOFT = { [C.blue]: C.blueSoft, [C.purple]: C.purpleSoft, [C.green]: C.greenSoft, [C.orange]: C.orangeSoft, [C.red]: C.redSoft, [C.teal]: C.tealSoft, [C.slate]: C.slateSoft, [C.pink]: C.pinkSoft };
const soft = (c) => SOFT[c] || C.slateSoft;
const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = "'Segoe UI', system-ui, -apple-system, Roboto, Arial, sans-serif";
const MONO = "Consolas, 'Cascadia Code', Menlo, monospace";

function marker(color) {
  const id = `a${color.replace('#', '')}`;
  return `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${color}"/></marker>`;
}

function svg(w, h, body, { title = '' } = {}) {
  const colors = Object.values(C);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${x(title)}" font-family="${FONT}">
<defs>${colors.map(marker).join('')}</defs>
<rect width="${w}" height="${h}" fill="${C.bg}" rx="12"/>
${title ? `<text x="${w / 2}" y="30" text-anchor="middle" font-size="17" font-weight="700" fill="${C.ink}">${x(title)}</text>` : ''}
${body}
</svg>`;
}

function text(tx, ty, str, o = {}) {
  const lines = Array.isArray(str) ? str : [str];
  const size = o.size || 14;
  const lh = o.lh || size * 1.3;
  const start = ty - ((lines.length - 1) * lh) / 2;
  return lines.map((l, i) => `<text x="${tx}" y="${start + i * lh}" text-anchor="${o.anchor || 'middle'}" dominant-baseline="middle" font-size="${size}" ${o.bold ? 'font-weight="700"' : ''} ${o.italic ? 'font-style="italic"' : ''} fill="${o.color || C.ink}" ${o.mono ? `font-family="${MONO}"` : ''}>${x(l)}</text>`).join('');
}

function box(bx, by, w, h, label, o = {}) {
  const color = o.color || C.slate;
  const fill = o.fill || soft(color);
  let s = `<rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="${o.rx ?? 12}" fill="${fill}" stroke="${color}" stroke-width="${o.sw || 2}" ${o.dashed ? 'stroke-dasharray="6 5"' : ''}/>`;
  const hasSub = o.sub !== undefined;
  if (o.icon) s += text(bx + w / 2, by + h / 2 - (hasSub ? 22 : 14), o.icon, { size: 22 });
  const ly = by + h / 2 + (o.icon ? 10 : 0) - (hasSub ? 9 : 0);
  if (label !== null && label !== undefined) s += text(bx + w / 2, ly, label, { size: o.size || 15, bold: o.bold !== false, color: o.textColor || C.ink, mono: o.mono });
  if (hasSub) s += text(bx + w / 2, ly + (Array.isArray(label) ? label.length * 10 : 0) + 20, o.sub, { size: o.subSize || 12, color: C.muted, mono: o.subMono });
  return s;
}

function arrow(x1, y1, x2, y2, o = {}) {
  const color = o.color || C.slate;
  const both = o.both ? `marker-start="url(#a${color.replace('#', '')})"` : '';
  let s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${o.sw || 2.2}" ${o.dashed ? 'stroke-dasharray="7 5"' : ''} marker-end="url(#a${color.replace('#', '')})" ${both}/>`;
  if (o.label) {
    const mx = (x1 + x2) / 2 + (o.dx || 0);
    const my = (y1 + y2) / 2 + (o.dy ?? -12);
    s += labelChip(mx, my, o.label, { color, mono: o.mono !== false, size: o.size || 12.5 });
  }
  return s;
}

function path(d, o = {}) {
  const color = o.color || C.slate;
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${o.sw || 2.2}" ${o.dashed ? 'stroke-dasharray="7 5"' : ''} ${o.arrow === false ? '' : `marker-end="url(#a${color.replace('#', '')})"`}/>`;
}

function labelChip(cx, cy, str, o = {}) {
  const lines = Array.isArray(str) ? str : [str];
  const size = o.size || 12.5;
  const w = Math.max(...lines.map((l) => l.length)) * size * (o.mono ? 0.6 : 0.55) + 14;
  const h = lines.length * size * 1.35 + 8;
  return `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="7" fill="#fff" stroke="${o.color || C.line}" stroke-width="1"/>` +
    text(cx, cy, lines, { size, mono: o.mono, color: o.textColor || C.ink });
}

function note(nx, ny, w, h, str, o = {}) {
  return `<rect x="${nx}" y="${ny}" width="${w}" height="${h}" rx="8" fill="${o.fill || C.yellow}" stroke="${o.color || '#eab308'}" stroke-width="1.3"/>` +
    text(o.anchor === 'start' ? nx + 12 : nx + w / 2, ny + h / 2, str, { size: o.size || 13, anchor: o.anchor || 'middle', color: C.ink, mono: o.mono });
}

/**
 * Sequence diagram.
 * actors: [{ name, sub, color, icon }]
 * steps:  { from, to, label, color, dashed, sub } | { note, over: [i, j] | i, h } | { gap }
 */
function sequence({ title, actors, steps, width, colGap = 260 }) {
  const top = title ? 56 : 18;
  const w = width || Math.max(560, 90 + (actors.length - 1) * colGap + 90);
  const xs = actors.map((_, i) => (w - (actors.length - 1) * colGap) / 2 + i * colGap);
  let y = top + 86;
  let body = '';
  const rows = [];
  for (const st of steps) {
    if (st.gap) { y += st.gap; continue; }
    if (st.note !== undefined) {
      const over = Array.isArray(st.over) ? st.over : [st.over, st.over];
      const nx1 = xs[over[0]] - (over[0] === over[1] ? 115 : 70);
      const nx2 = xs[over[1]] + (over[0] === over[1] ? 115 : 70);
      const lines = Array.isArray(st.note) ? st.note : [st.note];
      const h = st.h || lines.length * 17 + 14;
      rows.push(note(nx1, y - 10, nx2 - nx1, h, lines, { mono: st.mono, size: 12.5 }));
      y += h + 14;
      continue;
    }
    const x1 = xs[st.from];
    const x2 = xs[st.to];
    const color = st.color || (st.dashed ? C.green : C.blue);
    const lines = Array.isArray(st.label) ? st.label : [st.label];
    const lh = 16;
    const labelY = y + 2;
    if (st.from === st.to) {
      const left = st.from === actors.length - 1 && actors.length > 1;
      const dir = left ? -1 : 1;
      rows.push(path(`M${x1} ${y + 8} h${50 * dir} v26 h${-48 * dir}`, { color, dashed: st.dashed }));
      rows.push(text(x1 + 60 * dir, y + 20, lines, { anchor: left ? 'end' : 'start', size: 12.5, mono: st.mono !== false, color: C.ink }));
      y += 52;
      continue;
    }
    const arrowY = labelY + lines.length * lh + 4;
    rows.push(text((x1 + x2) / 2, labelY + ((lines.length - 1) * lh) / 2, lines, { size: 12.5, mono: st.mono !== false, lh, color: st.textColor || C.ink }));
    rows.push(arrow(x1 + (x2 > x1 ? 6 : -6), arrowY, x2 + (x2 > x1 ? -8 : 8), arrowY, { color, dashed: st.dashed }));
    if (st.sub) rows.push(text((x1 + x2) / 2, arrowY + 15, st.sub, { size: 11.5, color: C.muted }));
    y = arrowY + (st.sub ? 34 : 24);
  }
  const h = y + 20;
  actors.forEach((a, i) => {
    const color = a.color || C.slate;
    body += `<line x1="${xs[i]}" y1="${top + 60}" x2="${xs[i]}" y2="${h - 18}" stroke="${C.line}" stroke-width="2" stroke-dasharray="4 5"/>`;
    body += box(xs[i] - 85, top, 170, 58, a.name, { color, sub: a.sub, icon: undefined, size: 15 });
  });
  return svg(w, h, body + rows.join(''), { title });
}

module.exports = { C, soft, svg, text, box, arrow, path, labelChip, note, sequence, x, MONO };
