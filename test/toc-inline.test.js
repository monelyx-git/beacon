import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inlineToc, afterTitle } from '../src/site/lib/toc-inline.js';

test('inlineToc lists headings by depth and escapes their text', () => {
  const html = inlineToc([{ depth: 2, slug: 'a', text: 'A <b> & "c"' }, { depth: 3, slug: 'b', text: 'B' }], 'On this page');
  assert.equal(html, '<details class="toc-inline" data-pagefind-ignore><summary>On this page</summary><ul><li class="d2"><a href="#a">A &lt;b&gt; &amp; &quot;c&quot;</a></li><li class="d3"><a href="#b">B</a></li></ul></details>');
});

test('inlineToc is empty without headings', () => {
  assert.equal(inlineToc([], 'On this page'), '');
});

test('afterTitle goes after the first h1, or first when there is none', () => {
  assert.equal(afterTitle('<h1 id="t">T</h1><p>x</p><h1>U</h1>', 'X'), '<h1 id="t">T</h1>X<p>x</p><h1>U</h1>');
  assert.equal(afterTitle('<p>x</p>', 'X'), 'X<p>x</p>');
});
