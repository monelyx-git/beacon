import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setDrawer, handleDrawerClick, isDrawerOpen } from '../src/site/lib/nav-drawer.js';

function fakeDoc() {
  const classes = new Set();
  const focused = [];
  const el = (name) => ({ name, attrs: {}, inert: false, setAttribute(k, v) { this.attrs[k] = v; }, focus() { focused.push(name); }, scrollIntoView() {} });
  const toggle = el('toggle');
  const current = el('current');
  const first = el('first');
  const outside = [el('content'), el('toc'), el('head'), toggle];
  const doc = {
    documentElement: { classList: { contains: (c) => classes.has(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } },
    querySelector: (s) => ({ '.menu-toggle': toggle, '#sidebar-nav [aria-current="page"]': doc.hasCurrent ? current : null, '#sidebar-nav a': first })[s] ?? null,
    querySelectorAll: () => outside,
    hasCurrent: true,
  };
  return { doc, toggle, outside, focused };
}

const target = (matches) => ({ closest: (s) => (matches.some((m) => s.includes(m)) ? {} : null) });

test('opening marks the page, makes the rest inert and focuses the current page link', () => {
  const { doc, toggle, outside, focused } = fakeDoc();
  assert.equal(setDrawer(doc, true), true);
  assert.equal(isDrawerOpen(doc), true);
  assert.equal(toggle.attrs['aria-expanded'], 'true');
  assert.ok(outside.every((e) => e.inert));
  assert.deepEqual(focused, ['current']);
});

test('opening falls back to the first link when the page is not in the nav', () => {
  const { doc, focused } = fakeDoc();
  doc.hasCurrent = false;
  setDrawer(doc, true);
  assert.deepEqual(focused, ['first']);
});

test('closing restores the page and returns focus to the menu button', () => {
  const { doc, toggle, outside, focused } = fakeDoc();
  setDrawer(doc, true);
  assert.equal(setDrawer(doc, false), true);
  assert.equal(isDrawerOpen(doc), false);
  assert.equal(toggle.attrs['aria-expanded'], 'false');
  assert.ok(outside.every((e) => !e.inert));
  assert.equal(focused.at(-1), 'toggle');
  assert.equal(setDrawer(doc, false), false);
});

test('clicks: menu toggles, close button and outside close, inside keeps it open', () => {
  const { doc } = fakeDoc();
  handleDrawerClick({ target: target(['.menu-toggle']) }, doc);
  assert.equal(isDrawerOpen(doc), true);
  handleDrawerClick({ target: target(['#sidebar-nav']) }, doc);
  assert.equal(isDrawerOpen(doc), true);
  handleDrawerClick({ target: target(['#sidebar-nav', '.menu-close']) }, doc);
  assert.equal(isDrawerOpen(doc), false);
  setDrawer(doc, true);
  handleDrawerClick({ target: target([]) }, doc);
  assert.equal(isDrawerOpen(doc), false);
});

test('clicks do nothing while the drawer is closed', () => {
  const { doc } = fakeDoc();
  assert.equal(handleDrawerClick({ target: target([]) }, doc), false);
  assert.equal(isDrawerOpen(doc), false);
});
