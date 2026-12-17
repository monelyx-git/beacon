const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** "On this page" for small screens: a closed <details>, no JS. Empty when the page has no headings. */
export function inlineToc(headings, label) {
  if (!headings.length) return '';
  const items = headings.map((h) => `<li class="d${h.depth}"><a href="#${esc(h.slug)}">${esc(h.text)}</a></li>`).join('');
  return `<details class="toc-inline" data-pagefind-ignore><summary>${esc(label)}</summary><ul>${items}</ul></details>`;
}

/** Puts `snippet` right after the content's own title, or first when it has none. */
export function afterTitle(html, snippet) {
  const end = html.indexOf('</h1>');
  return end < 0 ? snippet + html : html.slice(0, end + 5) + snippet + html.slice(end + 5);
}
