import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from '../src/cli/build.js';

const root = new URL('./fixtures/reader/', import.meta.url).pathname;
const read = (p) => readFile(join(root, 'dist', p), 'utf8');

before(() => build(root));
after(() => rm(join(root, 'dist'), { recursive: true, force: true }));

test('pages ship a sidebar toggle wired to the sidebar', async () => {
  const html = await read('guide/intro/index.html');
  assert.match(html, /<button[^>]*class="sidebar-toggle"[^>]*aria-controls="sidebar"[^>]*aria-expanded="true"/);
  assert.match(html, /<aside[^>]*id="sidebar"/);
});

test('pages ship a menu button wired to the navigation drawer', async () => {
  const html = await read('guide/intro/index.html');
  assert.match(html, /<button[^>]*class="menu-toggle"[^>]*aria-controls="sidebar-nav"[^>]*aria-expanded="false"[^>]*aria-label="Menu"/);
  assert.match(html, /<div class="sidebar-nav" id="sidebar-nav">\s*<button[^>]*class="menu-close"[^>]*aria-label="Close menu"[\s\S]*<nav[^>]*aria-label="Documentation"/);
});

test('small screens get the TOC right after the title', async () => {
  const intro = await read('guide/intro/index.html');
  assert.match(intro, /<h1>Introduction<\/h1>\s*<details class="toc-inline" data-pagefind-ignore><summary>On this page<\/summary><ul><li class="d2"><a href="#why">Why<\/a>/);
  const own = await read('own-h1/index.html');
  assert.match(own, /My own heading<\/h1><details class="toc-inline"[^>]*>[\s\S]*?href="#details"/);
  assert.doesNotMatch(await read('404.html'), /toc-inline/);
});

const sidebar = (html) => html.match(/<nav[^>]*aria-label="Documentation"[\s\S]*?<\/nav>/)[0];

test('collapsible groups open on the branch holding the current page', async () => {
  const tuning = sidebar(await read('guide/advanced/tuning/index.html'));
  assert.match(tuning, /<details open>(?:(?!<\/details>)[\s\S])*Advanced/);
  assert.doesNotMatch(sidebar(await read('index.html')), /<details open/);
});

test('pages end with a pager in the page language', async () => {
  const intro = await read('guide/intro/index.html');
  assert.match(intro, /<nav class="pager" aria-label="Previous and next page"[^>]*data-pagefind-ignore/);
  assert.match(intro, /class="pager"[\s\S]*href="\/guide\/setup\/"/);
  assert.doesNotMatch(await read('index.html'), /<small>Previous<\/small>/);
  assert.doesNotMatch(await read('404.html'), /class="pager"/);
});

test('anchors do not enter the search text or the TOC', async () => {
  const html = await read('guide/intro/index.html');
  assert.match(html, /<h2 id="why">Why<a class="anchor"[^>]*data-pagefind-ignore>#<\/a><\/h2>/);
  assert.match(html, /<a href="#why">Why<\/a>/);
});

test('edit link points at the source file', async () => {
  const html = await read('guide/intro/index.html');
  assert.match(html, /href="https:\/\/github\.com\/acme\/docs\/edit\/main\/docs\/guide\/intro\.md"[^>]*>Edit this page</);
  assert.doesNotMatch(await read('404.html'), /Edit this page/);
});

test('build writes a .md file per page', async () => {
  const intro = await read('guide/intro.md');
  assert.ok(intro.startsWith('# Introduction\n'));
  assert.doesNotMatch(intro, /^---/m);
  assert.ok(await read('index.md'));
  assert.match(await read('guide/setup.md'), /import X from "\.\/x"/);
  assert.equal((await read('own-h1.md')).match(/^# /gm).length, 1);
});

test('pages have a copy-page button pointing at their Markdown', async () => {
  assert.match(await read('guide/intro/index.html'), /<button[^>]*class="copy-page"[^>]*data-md="\/guide\/intro\.md"[^>]*data-pagefind-ignore/);
  assert.doesNotMatch(await read('404.html'), /copy-page/);
});

test('build writes llms.txt', async () => {
  const txt = await read('llms.txt');
  assert.ok(txt.startsWith('# Reader\n'));
  assert.match(txt, /https:\/\/docs\.example\.com\/guide\/intro\.md/);
});

test('top-level folders are always-open sections, nested ones collapse', async () => {
  const nav = sidebar(await read('guide/intro/index.html'));
  // Guide is a section: its title and pages are not inside a <details>.
  assert.match(nav, /<li class="section"><span class="group">Guide<\/span><ul>/);
  assert.doesNotMatch(nav, /<details[^>]*><summary><span class="group">Guide/);
  // Advanced is nested, so it collapses, and stays closed away from its own pages.
  assert.match(nav, /<details><summary><span class="group">Advanced<\/span><\/summary>/);
});
