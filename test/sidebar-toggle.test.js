import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toggleSidebar, isSidebarShortcut } from '../src/site/lib/sidebar-toggle.js';
import { SIDEBAR_KEY } from '../src/site/lib/theme-script.js';

const fakeDoc = () => {
  const classes = new Set();
  return { classes, documentElement: { classList: { contains: (c) => classes.has(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } } };
};

test('toggleSidebar flips the class and stores the choice', () => {
  const doc = fakeDoc();
  const stored = [];
  const storage = { setItem: (k, v) => stored.push([k, v]) };
  assert.equal(toggleSidebar(doc, storage), true);
  assert.equal(doc.classes.has('sidebar-hidden'), true);
  assert.equal(toggleSidebar(doc, storage), false);
  assert.deepEqual(stored, [[SIDEBAR_KEY, 'hidden'], [SIDEBAR_KEY, 'visible']]);
});

test('toggleSidebar survives blocked storage', () => {
  const doc = fakeDoc();
  assert.equal(toggleSidebar(doc, { setItem: () => { throw new Error('blocked'); } }), true);
  assert.equal(doc.classes.has('sidebar-hidden'), true);
});

test('isSidebarShortcut is a plain [ outside text fields', () => {
  assert.equal(isSidebarShortcut({ key: '[' }), true);
  assert.equal(isSidebarShortcut({ key: '[', metaKey: true }), false);
  assert.equal(isSidebarShortcut({ key: '[', target: { closest: () => ({}) } }), false);
  assert.equal(isSidebarShortcut({ key: ']' }), false);
});

test('revealCurrent centers a link that starts below the sidebar fold, and leaves a visible one alone', async () => {
  const { revealCurrent } = await import('../src/site/lib/sidebar-toggle.js');
  const sidebar = { scrollTop: 0, getBoundingClientRect: () => ({ top: 0, bottom: 400, height: 400 }) };
  const link = (top) => ({ getBoundingClientRect: () => ({ top, bottom: top + 40, height: 40 }) });
  assert.equal(revealCurrent(sidebar, link(100)), false);
  assert.equal(sidebar.scrollTop, 0);
  assert.equal(revealCurrent(sidebar, link(900)), true);
  assert.equal(sidebar.scrollTop, 720);
  assert.equal(revealCurrent(sidebar, null), false);
});
