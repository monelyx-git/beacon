// Small-screen navigation drawer. CSS only treats it as a drawer below 1024px, and only once the
// inline head script has marked the page with `js`; these handlers are harmless on desktop.
const OPEN = 'nav-open';

// Everything outside the drawer a reader could focus or click: the rest of the page and the top bar.
const outside = (doc) => [...doc.querySelectorAll('.shell > :not(.sidebar), .sidebar > :not(.sidebar-nav)')];

/** Opens or closes the drawer. Returns true when the state changed. */
export function setDrawer(doc, open) {
  const root = doc.documentElement;
  if (root.classList.contains(OPEN) === open) return false;
  root.classList.toggle(OPEN, open);
  const toggle = doc.querySelector('.menu-toggle');
  toggle?.setAttribute('aria-expanded', String(open));
  for (const el of outside(doc)) el.inert = open;
  if (open) {
    const target = doc.querySelector('#sidebar-nav [aria-current="page"]') ?? doc.querySelector('#sidebar-nav a');
    target?.scrollIntoView?.({ block: 'center' });
    target?.focus({ preventScroll: true });
  } else {
    toggle?.focus({ preventScroll: true });
  }
  return true;
}

export const isDrawerOpen = (doc) => doc.documentElement.classList.contains(OPEN);

/** Menu button toggles; the close button or any click outside the drawer closes it. */
export function handleDrawerClick(e, doc) {
  const t = e.target;
  if (t.closest?.('.menu-toggle')) return setDrawer(doc, !isDrawerOpen(doc));
  if (!isDrawerOpen(doc)) return false;
  if (t.closest?.('.menu-close') || !t.closest?.('#sidebar-nav')) return setDrawer(doc, false);
  return false;
}
