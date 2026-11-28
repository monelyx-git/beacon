// Slow (packs Beacon and runs a real pnpm install): `npm run test:pnpm`, not part of `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const repo = new URL('../../', import.meta.url).pathname;
const basic = new URL('../fixtures/basic/', import.meta.url).pathname;

const run = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, `${cmd} ${args.join(' ')}\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
};

test('beacon build works from a pnpm strict (isolated) install and leaves no .prerender in dist', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'beacon-pnpm-'));
  try {
    const tarball = run('npm', ['pack', '--pack-destination', dir, '--silent'], repo).trim().split('\n').pop();
    await cp(join(basic, 'content'), join(dir, 'content'), { recursive: true });
    await cp(join(basic, 'beacon.config.json'), join(dir, 'beacon.config.json'));
    // A Markdown image goes through Astro's image service (sharp), which must resolve too.
    await mkdir(join(dir, 'content/img'));
    await writeFile(join(dir, 'content/img/pic.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64'));
    await writeFile(join(dir, 'content/index.md'), '# Home\n\n![pixel](./img/pic.png)\n');
    await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'pnpm-strict', private: true, devDependencies: { '@monelyx/beacon': `file:${tarball}` } }));
    run('pnpm', ['install', '--prefer-offline', '--ignore-workspace'], dir);
    run(join(dir, 'node_modules/.bin/beacon'), ['build'], dir);
    assert.ok((await readdir(join(dir, 'dist'))).includes('index.html'));
    assert.ok((await readdir(join(dir, 'dist/_astro'))).some((f) => /^pic\..*\.webp$/.test(f)), 'optimized image');
    assert.deepEqual((await readdir(join(dir, 'dist'))).filter((f) => f.startsWith('.')), []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
