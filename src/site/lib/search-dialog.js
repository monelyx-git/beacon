import { loadPagefind, runSearch } from './search.js';
import { t } from './strings.js';

/** Text for the live status line: empty before typing, then a count, "No results", or unavailable. */
export const statusText = (s, results, failed) =>
  failed ? s.searchUnavailable
    : results === null ? ''
    : results.length ? `${results.length} ${results.length === 1 ? s.result : s.results}`
    : s.noResults;

// `beacon dev` serves pages straight from the source; only `beacon build` writes the Pagefind index.
const DEV = import.meta.env?.DEV;

/** Where an arrow key moves focus: -1 is the input, 0..count-1 the results. Up from the first result returns to the input. */
export const nextIndex = (current, key, count) =>
  key === 'ArrowDown' ? Math.min(current + 1, count - 1) : Math.max(current - 1, -1);

/** One result row. The excerpt is Pagefind's HTML: page text it escaped, plus <mark> around matches. */
function item(doc, r) {
  const li = doc.createElement('li');
  li.innerHTML = '<a><strong></strong><span></span></a>';
  const a = li.firstChild;
  a.setAttribute('href', r.url);
  a.firstChild.textContent = r.title;
  if (r.section) a.firstChild.after(Object.assign(doc.createElement('small'), { textContent: r.section }));
  a.lastChild.innerHTML = r.excerpt;
  return li;
}

function create(doc, base) {
  const s = t(doc.documentElement.lang);
  const dialog = doc.createElement('dialog');
  dialog.className = 'search';
  dialog.setAttribute('aria-label', s.searchLabel);
  dialog.innerHTML = '<input type="search" autofocus><p class="search-status" role="status"></p><ul hidden></ul>';
  const [input, status, list] = dialog.children;
  input.setAttribute('aria-label', s.searchLabel);
  input.placeholder = s.searchPlaceholder;
  list.setAttribute('aria-label', s.resultsLabel);

  let results = null;
  let timer;
  let latest = 0;
  const show = (found, failed = false) => {
    results = found;
    status.textContent = statusText(s, found, failed);
    list.replaceChildren(...(found ?? []).map((r) => item(doc, r)));
    list.hidden = !found?.length;
  };

  if (DEV) status.textContent = s.searchDev;
  input.addEventListener('input', () => {
    if (DEV) return;
    clearTimeout(timer);
    const query = input.value;
    // Every keystroke starts a new search; answers to older ones are dropped.
    const id = ++latest;
    if (!query.trim()) return show(null);
    timer = setTimeout(async () => {
      try {
        const found = await runSearch(await loadPagefind(base), query);
        if (id === latest) show(found);
      } catch (err) {
        console.error('beacon search failed:', err);
        if (id === latest) show(null, true);
      }
    }, 120);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && results?.[0]) location.href = results[0].url;
    // type=search clears its text on the first Escape; one press should close the dialog.
    if (e.key === 'Escape') { e.preventDefault(); dialog.close(); }
  });
  // Arrow keys move real focus between the input and the result links, so Enter and screen readers just work.
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const links = [...list.querySelectorAll('a')];
    if (!links.length) return;
    e.preventDefault();
    const i = nextIndex(links.indexOf(doc.activeElement), e.key, links.length);
    (i < 0 ? input : links[i]).focus();
  });
  // A click on the backdrop lands on the dialog element itself.
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  doc.body.append(dialog);
  return dialog;
}

let dialog;
/** Builds the dialog once, then opens it. The browser handles focus return and the backdrop. */
export function openSearch(base, doc = document) {
  dialog ??= create(doc, base);
  if (!dialog.open) dialog.showModal();
}
