import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runSearch, loadPagefind } from '../src/site/lib/search.js';

const fakePagefind = (docs) => {
  const calls = [];
  return {
    calls,
    search: async (q) => { calls.push(q); return { results: docs.map((d) => ({ data: async () => d })) }; },
  };
};

test('blank queries return nothing and never hit the index', async () => {
  const pf = fakePagefind([{ url: '/a/', meta: { title: 'A' }, excerpt: 'x' }]);
  assert.deepEqual(await runSearch(pf, '   '), []);
  assert.deepEqual(pf.calls, []);
});

test('results are mapped to url, title and excerpt and capped by the limit', async () => {
  const docs = Array.from({ length: 12 }, (_, i) => ({ url: `/p${i}/`, meta: { title: `P${i}` }, excerpt: `e<mark>${i}</mark>` }));
  const out = await runSearch(fakePagefind(docs), ' backup ', 8);
  assert.equal(out.length, 8);
  assert.deepEqual(out[0], { url: '/p0/', title: 'P0', excerpt: 'e<mark>0</mark>' });
});

test('a result whose matches sit under a heading links to that section', async () => {
  const sub = (title, url, n) => ({ title, url, excerpt: `${title} <mark>x</mark>`, locations: Array(n).fill(0) });
  const docs = [
    { url: '/a/', meta: { title: 'A' }, excerpt: 'page', sub_results: [sub('A', '/a/#a', 1), sub('Install', '/a/#install', 3), sub('Usage', '/a/#usage', 2)] },
    { url: '/b/', meta: { title: 'B' }, excerpt: 'page', sub_results: [sub('B', '/b/#b', 2), sub('Notes', '/b/#notes', 1)] },
  ];
  const [a, b] = await runSearch(fakePagefind(docs), 'x');
  assert.deepEqual(a, { url: '/a/#install', title: 'A', section: 'Install', excerpt: 'Install <mark>x</mark>' });
  assert.deepEqual(b, { url: '/b/', title: 'B', excerpt: 'page' });
});

test('a result without a title falls back to its url', async () => {
  const out = await runSearch(fakePagefind([{ url: '/x/', excerpt: '' }]), 'x');
  assert.equal(out[0].title, '/x/');
});

test('loadPagefind imports once from the base path and sets the base url', async () => {
  const imported = [];
  const options = [];
  const importer = async (url) => { imported.push(url); return { options: async (o) => options.push(o), search: async () => ({ results: [] }) }; };
  const a = await loadPagefind('/docs/', importer);
  const b = await loadPagefind('/docs/', importer);
  assert.equal(a, b);
  assert.deepEqual(imported, ['/docs/pagefind/pagefind.js']);
  assert.deepEqual(options, [{ baseUrl: '/docs/' }]);
});

test('loadPagefind adds the slash a base path lacks', async () => {
  const imported = [];
  const importer = async (url) => { imported.push(url); return { options: async () => {}, search: async () => ({ results: [] }) }; };
  await loadPagefind('/guides', importer);
  await loadPagefind('/', importer);
  assert.deepEqual(imported, ['/guides/pagefind/pagefind.js', '/pagefind/pagefind.js']);
});

test('a failed load is not cached: the next call retries', async () => {
  let calls = 0;
  const importer = async () => {
    calls += 1;
    if (calls === 1) throw new Error('network blip');
    return { options: async () => {}, search: async () => ({ results: [] }) };
  };
  await assert.rejects(loadPagefind('/retry/', importer), /network blip/);
  const pf = await loadPagefind('/retry/', importer);
  assert.equal(typeof pf.search, 'function');
  assert.equal(calls, 2);
});

test('statusText: empty before a query, then a count, no results, or unavailable', async () => {
  const { statusText } = await import('../src/site/lib/search-dialog.js');
  const s = { result: 'result', results: 'results', noResults: 'No results', searchUnavailable: 'Search is unavailable.' };
  assert.equal(statusText(s, null, false), '');
  assert.equal(statusText(s, [{}], false), '1 result');
  assert.equal(statusText(s, [{}, {}], false), '2 results');
  assert.equal(statusText(s, [], false), 'No results');
  assert.equal(statusText(s, null, true), 'Search is unavailable.');
});

test('nextIndex moves down through results, stops at the last, and goes back up to the input', async () => {
  const { nextIndex } = await import('../src/site/lib/search-dialog.js');
  assert.equal(nextIndex(-1, 'ArrowDown', 3), 0);
  assert.equal(nextIndex(2, 'ArrowDown', 3), 2);
  assert.equal(nextIndex(0, 'ArrowUp', 3), -1);
  assert.equal(nextIndex(-1, 'ArrowUp', 3), -1);
});
