# Beacon mobile reading: design

## Intent

Make Beacon pages comfortable to read on phones and tablets. Today, below 1024px the whole sidebar renders as a static block above the content, so a reader scrolls past the full navigation on every page, and "On this page" disappears. Desktop stays as it is.

## Goals

- Below 1024px, the content is the first thing a reader sees: a compact top bar (brand, theme, search, menu), then the page.
- The navigation opens in a drawer from a menu button and closes with Escape, the close button, or a tap outside.
- "On this page" is available on small screens, collapsed by default.
- Comfortable touch targets (about 44px) and no horizontal page scroll from long words, tables, code or tab lists.

## Non-goals

Changing the desktop layout, swipe gestures, remembering the drawer state, a bottom navigation bar, any new dependency or new JS island.

## Anti-goals

- Navigation that cannot be reached without JavaScript.
- A budget regression: JS < 30 KB, CSS < 20 KB, inline theme script < 1 KB. Soft target for this work (same as reader features): at most +2 KB gz JS and +1.5 KB gz CSS on a plain page versus 2.41 KB JS and 3.32 KB CSS today.
- Motion that ignores `prefers-reduced-motion`.

## Decisions (my calls, please review)

- **No duplicated chrome.** The sidebar itself becomes the top bar on small screens: its head (brand, theme toggle), the search button and a new menu button stay visible in one row. The navigation and the language switcher are wrapped in `<div class="sidebar-nav" id="sidebar-nav">`, which is `display: contents` on desktop (layout unchanged) and the drawer on small screens. Duplicating the brand would duplicate ids inside custom `logo.html` files.
- **Progressive enhancement.** The inline head script adds a `js` class to `<html>`. Only `html.js` turns the navigation into a hidden drawer; without JavaScript the navigation stays a static block under the top bar (today's behavior) and the menu button is hidden.
- **Drawer behavior.** The menu button toggles `html.nav-open` and its `aria-expanded`. While open, everything outside the drawer is `inert` (no focus or clicks leave the drawer), page scroll is locked, focus moves to the current page link (scrolled into view), and on close focus returns to the menu button. Escape, the close button inside the drawer, and a click on the dimmed backdrop close it. Growing the window past 1024px closes it. These are a few handlers in the existing delegated page script, in a small tested module (`nav-drawer.js`).
- **Inline TOC.** A `<details class="toc-inline">` with the same links as the right-hand TOC, placed right after the page title (after the layout's `<h1>`, or after the first `</h1>` when the content brings its own). Hidden at 1025px and up, `data-pagefind-ignore`, no JS.
- **Touch and overflow.** Below 1024px, sidebar and TOC links and the top bar buttons get about 44px of height. Long words and URLs wrap (`overflow-wrap: break-word` on the content, `anywhere` for inline code), images scale down, and tab lists scroll horizontally.
- **Strings.** New chrome strings `menu` ("Menu" / "Menú") and `closeMenu` ("Close menu" / "Cerrar menú") go in both dictionaries.

## Left to the builder

Menu and close glyphs, exact top bar spacing, drawer width (around `min(20rem, 85vw)`), easing. Check in a real browser at 375px and 768px.
