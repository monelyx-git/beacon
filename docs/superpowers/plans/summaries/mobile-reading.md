# Mobile reading summary (improvement plan, phase 1)

Design: `docs/superpowers/specs/2026-12-17-mobile-reading-design.md`.

## Done
- Below 1024px the sidebar is a sticky top bar (brand, theme, search, menu) instead of the full navigation above every page.
- The navigation opens in a drawer: focus goes to the current page link, the rest of the page is `inert` and scroll is locked; Escape, the close button, a tap outside, or growing past 1024px closes it, and focus returns to the menu button. Logic lives in `nav-drawer.js` (unit tested), wired into the existing page script.
- Without JavaScript (no `js` class from the inline head script) the navigation is a plain block under the bar, and the bar is not sticky.
- "On this page" is a closed `<details>` right after the title (also when the content brings its own `# heading`), with no JS; headings clear the sticky bar when reached from a `#` link.
- Long URLs and inline code wrap; tables and tab lists scroll inside their own box; images scale down; touch targets are about 44px.
- Desktop layout unchanged (checked at 1280px). No new dependencies. 178 unit and build tests pass (174 before); e2e gained 9 checks for the drawer, overflow and scroll offset.

## Measured (components fixture)
- `/static/`: JS 2.73 KB gz (< 30; was 2.41), CSS 3.75 KB gz (< 20; was 3.32), inline script 337 B (< 1024; was 317).
- Tabs page 12.25 KB JS. Search open: 35.72 KB gz (< 36; was 35.37).
- Soft target was at most +2 KB JS and +1.5 KB CSS: met (+0.32 KB JS, +0.43 KB CSS).
- Lighthouse (mobile emulation, median of 3): `/static/`, `/tabs/`, `/wide/` 100/100/100.
- `node scripts/e2e.mjs`: all checks passed, twice in a row.

## Open
- Search open is now 0.28 KB under its 36 KB budget. The next change to the shared page script will cross it; options: load the drawer and copy handlers lazily, or split search's own budget from the page script's. Needs a decision before Phase 2 (search).
- The code block "Copy" button covers the end of long lines on narrow screens (it was already like this). Planned for Phase 3 (code blocks).
- Not checked on real devices: iOS Safari (`inert`, `100dvh`-style fixed drawer, scroll lock) and Android Chrome; only headless Chrome emulation.
- The e2e resize check needs `Page.bringToFront`: headless Chrome does not fire media query events in a background tab.
- `scripts/lighthouse.mjs` calls `pnpm exec`; it fails where pnpm is not on `PATH`.
