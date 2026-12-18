# Finding things summary (improvement plan, phase 2)

## Done
- Search dialog rewritten in plain JavaScript (ADR 0009, owner approved): opening search no longer downloads Preact. Same behavior, and every earlier e2e search check passes unchanged.
- Arrow keys move real focus from the input through the result links and back, so Enter and screen readers work without extra ARIA.
- When most matches sit under one heading, the result links to that heading and shows its name under the page title.
- The status line says "1 result" (was "1 results"), in English and Spanish.
- `beacon dev` explains in the search dialog that search needs `beacon build`, instead of failing on the first query.
- Breadcrumbs are a `<nav>` list, and folders that have their own page are links (base path included). They are no longer part of the search text.
- On desktop, a sidebar taller than the window starts scrolled to the current page; the page itself does not move.
- No new dependencies. 183 unit and build tests pass (178 before); e2e gained 5 checks.

## Measured (components fixture)
- `/static/`: JS 2.71 KB gz (< 30; was 2.73), CSS 3.84 KB gz (< 20; was 3.75), inline script 337 B (< 1024).
- Search open: 30.02 KB gz (< 36; was 35.72), so there is about 6 KB of room again.
- Tabs page 12.13 KB JS. Tabs page with search open 42.35 KB (not budgeted; `main` measured 42.16, since Preact was already loaded there).
- Lighthouse (mobile emulation, median of 3): `/static/`, `/tabs/`, `/wide/` 100/100/100. Lighthouse does not open the search dialog, so the dialog's accessibility is covered only by the e2e checks.
- `node scripts/e2e.mjs`: all checks passed.

## Open
- Tried and dropped: turning off Vite's module preload saved only 0.11 KB and needed a plugin reaching into Astro's build config.
- The dev notice was checked by hand in a browser against `beacon dev`; there is no automated test for it, because the e2e script only serves a built site.
- Search results still come from one language at a time (the page's `<html lang>`), as designed.
