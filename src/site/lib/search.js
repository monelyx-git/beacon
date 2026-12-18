/**
 * Top results for a query as plain objects; blank queries never touch the index.
 * When most matches sit under one heading, the result links to that heading and names it as `section`.
 */
export async function runSearch(pagefind, query, limit = 8) {
  const q = query.trim();
  if (!q) return [];
  const { results } = await pagefind.search(q);
  return Promise.all(results.slice(0, limit).map(async (r) => {
    const d = await r.data();
    const title = d.meta?.title ?? d.url;
    const best = (d.sub_results ?? []).reduce((a, b) => (!a || b.locations.length > a.locations.length ? b : a), null);
    // Pagefind's first sub-result is the page's own title, linked to its h1: that is the page, not a section.
    if (best && best.title !== title) return { url: best.url, title, section: best.title, excerpt: best.excerpt };
    return { url: d.url, title, excerpt: d.excerpt };
  }));
}

const loading = new Map();
/**
 * Loads Pagefind once per base path, on first use. A failed load is forgotten so the next query retries.
 * `importer` exists so tests need no browser.
 */
export function loadPagefind(base, importer = (url) => import(/* @vite-ignore */ url)) {
  if (!loading.has(base)) {
    // Astro's BASE_URL has no trailing slash when the site lives under a path (`/docs`).
    const root = base.endsWith('/') ? base : `${base}/`;
    const pending = importer(`${root}pagefind/pagefind.js`).then(async (pf) => {
      await pf.options({ baseUrl: base });
      return pf;
    });
    pending.catch(() => loading.delete(base));
    loading.set(base, pending);
  }
  return loading.get(base);
}
