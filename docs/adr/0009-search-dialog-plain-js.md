# 0009. Search dialog in plain JavaScript (amends 0006 and 0008)

Status: accepted (owner approved on 2026-12-18)

## Context
Opening search shipped 35.72 KB gzipped JS against its 36 KB budget: Pagefind's runtime and worker 25.6 KB, Preact with hooks and the JSX runtime 6.2 KB, the dialog 1.85 KB, the page script and Vite's preload helper about 2 KB. The planned search improvements (keyboard navigation through results, the section a result belongs to, a notice in `beacon dev`) did not fit in the 0.28 KB left. Turning off Vite's module preload saved only 0.11 KB and needed a plugin that reaches into Astro's own build config, so it was dropped.

## Decision
The search dialog is plain DOM code (`src/site/lib/search-dialog.js`), like the copy button, theme toggle and navigation drawer. It still loads on first open, and Pagefind still loads on the first query. Preact stays for the tabs island; ADR 0006's "search UI later" no longer applies, and ADR 0008's "small Preact dialog" becomes a plain one.

## Consequences
- Opening search no longer downloads Preact (about 6 KB gz less), which leaves room for the planned improvements within the unchanged 36 KB budget.
- On a page with tabs, Preact is already loaded, so search costs about the same there as before.
- The dialog builds its DOM by hand. Result excerpts come from Pagefind as HTML with `<mark>`; they are inserted as before, and the existing e2e check that only `<mark>` elements appear in excerpts still applies.
