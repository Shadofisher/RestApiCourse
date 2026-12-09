'use strict';
/**
 * A small, dependency-free Markdown -> HTML renderer for the course app.
 * Supports: headings, paragraphs, emphasis, inline code, links, images (as figures),
 * fenced code blocks, ordered/unordered nested lists, tables, blockquote callouts,
 * horizontal rules and pass-through HTML lines (<details>, <summary>, <div>...).
 */

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');

function inline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code>${esc(code)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  // keep inline HTML tags such as <kbd>, <br>, <span ...>
  const tags = [];
  s = s.replace(/<\/?(kbd|br|span|sup|sub|mark|abbr|em|strong|b|i|u)(\s[^>]*)?\/?>/gi, (t) => {
    tags.push(t);
    return `\u0001${tags.length - 1}\u0001`;
  });
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, alt, src) => `<img src="${fixSrc(src)}" alt="${alt}">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => {
    const ext = /^https?:/.test(href);
    return `<a href="${fixHref(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w*])\*([^*\s][^*]*)\*(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^\w])_([^_\s][^_]*)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => tags[i]);
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[i]);
  return s;
}

function fixSrc(src) {
  const m = /diagrams\/([\w.-]+\.svg)$/.exec(src);
  return m ? `/diagrams/${m[1]}` : src;
}

function fixHref(href) {
  // Links between lessons: 03-resources.md -> #/module/03
  const m = /(?:^|\/)(\d\d)-[\w-]+\.md(#.*)?$/.exec(href);
  if (m) return `#/module/${m[1]}`;
  return href;
}

function render(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const toc = [];

  while (i < lines.length) {
    const line = lines[i];

    // fenced code
    const fence = /^```\s*([\w+-]*)\s*(.*)$/.exec(line);
    if (fence) {
      const lang = fence[1] || 'text';
      const title = fence[2] || '';
      const buf = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      const code = buf.join('\n');
      const runnable = /curl(\.exe)?\s/.test(code) && /localhost:4000/.test(code);
      out.push(`<div class="codeblock" data-lang="${lang}">` +
        `<div class="codebar"><span>${esc(title || lang)}</span><span class="codeactions">` +
        (runnable ? '<button class="btn-run" title="Open this request in the API Playground">▶ Try in Playground</button>' : '') +
        '<button class="btn-copy">Copy</button></span></div>' +
        `<pre><code class="lang-${lang}">${esc(code)}</code></pre></div>`);
      continue;
    }

    // blank
    if (!line.trim()) { i++; continue; }

    // heading
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const html = inline(h[2]);
      const id = slug(h[2]);
      if (level === 2) toc.push({ id, text: h[2].replace(/[`*_]/g, '') });
      out.push(`<h${level} id="${id}">${html}</h${level}>`);
      i++;
      continue;
    }

    // hr
    if (/^(-{3,}|\*{3,})\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

    // pass-through HTML line
    if (/^\s*<\/?[a-zA-Z][^>]*>/.test(line) && !/^\s*<(kbd|code|strong|em|a)\b/.test(line)) {
      out.push(line);
      i++;
      continue;
    }

    // table
    if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => inline(c.trim().replace(/\\\|/g, '|')));
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push('<div class="tablewrap"><table><thead><tr>' + head.map((c) => `<th>${c}</th>`).join('') +
        '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${c}</td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }

    // blockquote / callout
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      const first = buf[0] || '';
      const kind = /^\*\*(Tip|Note|Warning|Real world|Remember|Key idea|Try it|Analogy|Expert)/i.exec(first);
      const cls = kind ? kind[1].toLowerCase().replace(/\s+/g, '-') : 'quote';
      out.push(`<blockquote class="callout callout-${cls}">${render(buf.join('\n')).html}</blockquote>`);
      continue;
    }

    // lists
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const [html, next] = parseList(lines, i);
      out.push(html);
      i = next;
      continue;
    }

    // image on its own line -> figure
    const img = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/.exec(line);
    if (img) {
      out.push(`<figure><img src="${fixSrc(img[2])}" alt="${esc(img[1])}"><figcaption>${inline(img[1])}</figcaption></figure>`);
      i++;
      continue;
    }

    // paragraph
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|>|\|)/.test(lines[i]) &&
      !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) && !/^\s*<\/?[a-zA-Z]/.test(lines[i]) && !/^!\[/.test(lines[i])) {
      buf.push(lines[i++]);
    }
    if (buf.length) out.push(`<p>${inline(buf.join(' '))}</p>`);
    else { out.push(`<p>${inline(lines[i])}</p>`); i++; }
  }
  return { html: out.join('\n'), toc };
}

function parseList(lines, start) {
  const indentOf = (l) => /^(\s*)/.exec(l)[1].length;
  const baseIndent = indentOf(lines[start]);
  const ordered = /^\s*\d+\./.test(lines[start]);
  const items = [];
  let i = start;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) {
      // blank line: continue list only if next line is an item/continuation at >= base indent
      const nxt = lines[i + 1];
      if (nxt && indentOf(nxt) >= baseIndent && /^\s*([-*]|\d+\.)\s+/.test(nxt) && indentOf(nxt) === baseIndent) { i++; continue; }
      if (nxt && indentOf(nxt) > baseIndent && nxt.trim()) { i++; continue; }
      break;
    }
    const ind = indentOf(l);
    const m = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(l);
    if (ind === baseIndent && m) {
      items.push({ text: [m[2]], children: [] });
      i++;
    } else if (ind > baseIndent && m) {
      const [html, next] = parseList(lines, i);
      items[items.length - 1].children.push(html);
      i = next;
    } else if (ind > baseIndent && items.length) {
      if (/^\s*```/.test(l)) {
        // fenced code inside a list item
        const buf = [];
        const strip = ind;
        buf.push(l.slice(strip));
        i++;
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++].slice(strip));
        buf.push('```');
        i++;
        items[items.length - 1].children.push(render(buf.join('\n')).html);
      } else {
        items[items.length - 1].text.push(l.trim());
        i++;
      }
    } else break;
  }
  const tag = ordered ? 'ol' : 'ul';
  const html = `<${tag}>` + items.map((it) => {
    let t = inline(it.text.join(' '));
    t = t.replace(/^\[ \]\s/, '<span class="checkbox"></span> ').replace(/^\[x\]\s/i, '<span class="checkbox checked"></span> ');
    return `<li>${t}${it.children.join('')}</li>`;
  }).join('') + `</${tag}>`;
  return [html, i];
}

module.exports = { render };
