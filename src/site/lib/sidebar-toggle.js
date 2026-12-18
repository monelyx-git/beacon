import { SIDEBAR_KEY } from './theme-script.js';

/** Flips the sidebar class and remembers the choice; blocked storage only loses persistence. Returns true when hidden. */
export function toggleSidebar(doc, storage) {
  const hidden = !doc.documentElement.classList.contains('sidebar-hidden');
  doc.documentElement.classList.toggle('sidebar-hidden', hidden);
  doc.querySelector?.('.sidebar-toggle')?.setAttribute('aria-expanded', String(!hidden));
  try { storage.setItem(SIDEBAR_KEY, hidden ? 'hidden' : 'visible'); } catch { /* choice lasts for this page only */ }
  return hidden;
}

/** True for a plain `[` pressed outside text fields. */
export const isSidebarShortcut = (e) =>
  e.key === '[' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target?.closest?.('input, textarea, select, [contenteditable]');

/**
 * Scrolls a long sidebar so the current page's link is centered, when it would start out of view.
 * Only the sidebar's own scroll moves, never the page. Returns true when it scrolled.
 */
export function revealCurrent(sidebar, link) {
  if (!sidebar || !link) return false;
  const box = sidebar.getBoundingClientRect();
  const r = link.getBoundingClientRect();
  if (r.top >= box.top && r.bottom <= box.bottom) return false;
  sidebar.scrollTop += r.top - box.top - (box.height - r.height) / 2;
  return true;
}
