import { accessSync, constants, createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import { loadConfig } from './config.js';
import { mdPath, pageMarkdown, scanAssets, scanContent, rootRedirect } from './content.js';
import { assignLocales, homeHref, missingTranslations, navFor } from './locales.js';

const pkgRoot = fileURLToPath(new URL('../../', import.meta.url));
const VIRTUAL = 'virtual:beacon';
const RESOLVED = `\0${VIRTUAL}`;

/** Config, pages and nav for a project. Throws the user-facing config or content error. */
export async function loadSite(root) {
  const config = await loadConfig(root);
  // An .html logo is the author's own markup, inlined in the sidebar instead of served as an image.
  // shortcut: dev reads it once per start, restart to see edits.
  if (/\.html?$/i.test(config.logo ?? '')) {
    config.logoHtml = await readFile(join(root, config.logo), 'utf8');
    delete config.logo;
  }
  const contentDir = join(root, 'content');
  const locales = config.locales ?? ['en'];
  const pages = assignLocales(await scanContent(contentDir), config.locales);
  const navs = Object.fromEntries(locales.map((code) => [code, navFor(pages, code, locales)]));
  const nav = navs[locales[0]];
  // A non-default locale without its own home page redirects its root to its first page, like `/` does.
  const localeRedirects = locales.slice(1).flatMap((code) => {
    const to = rootRedirect(navs[code], homeHref(code, locales));
    return to ? [{ slug: code, to }] : [];
  });
  return {
    config, pages, nav, navs, locales, localeRedirects, missing: missingTranslations(pages, locales),
    redirect: rootRedirect(nav), assets: await scanAssets(contentDir), contentDir,
  };
}

const moduleSource = ({ config, pages, navs, locales, localeRedirects, redirect, assets, contentDir }) => `
  export const assets = ${JSON.stringify(assets)};
  export const contentDir = ${JSON.stringify(contentDir)};
  export const config = ${JSON.stringify({ ...config, logo: config.logo ? `/${basename(config.logo)}` : undefined, favicon: config.favicon ? `/${basename(config.favicon)}` : undefined })};
  export const navs = ${JSON.stringify(navs)};
  export const locales = ${JSON.stringify(locales)};
  export const localeRedirects = ${JSON.stringify(localeRedirects)};
  export const redirect = ${JSON.stringify(redirect)};
  export const pages = [${pages.map((p) => `{ ...${JSON.stringify({ slug: p.slug, file: p.file, title: p.title, description: p.description, locale: p.locale, rel: p.rel })}, load: () => import(${JSON.stringify(p.file)}) }`).join(',')}];
`;

/** Exposes config, pages and nav to the bundled site as one virtual module; in dev it rescans on content changes. */
function beaconModule(root, initial, { watch }) {
  let site = initial;
  return {
    name: 'beacon-module',
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : undefined),
    load: (id) => (id === RESOLVED ? moduleSource(site) : undefined),
    configureServer(server) {
      if (!watch) return;
      const dir = join(root, 'content');
      server.watcher.add(dir);
      const refresh = async (file) => {
        if (!file.startsWith(dir) || !/\.mdx?$/.test(file)) return;
        try { site = await loadSite(root); } catch (err) { server.config.logger.error(err.message); return; }
        for (const env of Object.values(server.environments)) {
          const mod = env.moduleGraph.getModuleById(RESOLVED);
          if (mod) env.moduleGraph.invalidateModule(mod);
        }
        server.ws.send({ type: 'full-reload' });
      };
      for (const event of ['add', 'unlink', 'change']) server.watcher.on(event, refresh);
      // Images and files in content/ are copied by build; dev serves them from where they are.
      const base = new URL(site.config.site).pathname.replace(/\/$/, '');
      server.middlewares.use((req, res, next) => {
        let path;
        try { path = decodeURIComponent((req.url ?? '').split('?')[0]); } catch { return next(); }
        if (!path.startsWith(`${base}/`)) return next();
        const file = join(dir, path.slice(base.length));
        return site.assets.includes(file) ? sendFile(file, res) : next();
      });
      // Each page's Markdown, as `beacon build` writes it.
      server.middlewares.use(async (req, res, next) => {
        let path;
        try { path = decodeURIComponent((req.url ?? '').split('?')[0]); } catch { return next(); }
        const page = path.startsWith(`${base}/`) && site.pages.find((p) => `${base}/${mdPath(p.slug)}` === path);
        if (!page) return next();
        try {
          res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
          res.end(await pageMarkdown(page));
        } catch { res.statusCode = 404; res.end(); }
      });
      // The logo and favicon live in the user's project; build copies them, dev serves them.
      for (const file of [site.config.logo, site.config.favicon].filter(Boolean)) {
        server.middlewares.use(`/${basename(file)}`, (req, res) => sendFile(join(root, file), res));
      }
    },
  };
}

const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.pdf': 'application/pdf' };
const sendFile = (file, res) => {
  const type = TYPES[extname(file)];
  if (type) res.setHeader('Content-Type', type);
  createReadStream(file).on('error', () => { res.statusCode = 404; res.end(); }).pipe(res);
};

/**
 * Astro's image service chunk is written under <project>/dist/.prerender and re-exports `astro/assets/services/sharp`
 * by bare name, which pnpm's strict layout hides from there (`astro` is not a project dependency). Resolve it from
 * Beacon's own install instead; the service then finds `sharp` from its real location.
 */
const astroFromBeacon = {
  name: 'beacon-astro-services',
  enforce: 'pre',
  applyToEnvironment: (env) => env.name === 'astroImageService',
  resolveId(id) {
    return id.startsWith('astro/') ? { id: createRequire(import.meta.url).resolve(id), external: true } : undefined;
  },
};

/** Astro inline config shared by `build` and `dev`. */
export function astroConfig(root, site, { watch = false } = {}) {
  // shortcut: Astro writes .astro/ into its root (the package folder) and cannot move it; supporting read-only
  // installs would mean copying the bundled site into the project cache on every build.
  try { accessSync(pkgRoot, constants.W_OK); } catch {
    throw new Error(`beacon: ${pkgRoot} is not writable. Astro writes generated files next to the bundled site, so install @monelyx/beacon where your user can write (for example as a devDependency of your project).`);
  }
  const siteUrl = new URL(site.config.site);
  const work = join(root, 'node_modules/.cache/beacon');
  return {
    root: pkgRoot,
    srcDir: join(pkgRoot, 'src/site'),
    publicDir: join(pkgRoot, 'src/site/public'),
    outDir: join(root, 'dist'),
    cacheDir: join(work, 'cache'),
    configFile: false,
    site: siteUrl.origin,
    base: siteUrl.pathname,
    logLevel: 'warn',
    // Without include/exclude the Preact transform skips files under node_modules, i.e. every installed copy of Beacon.
    integrations: [mdx(), preact({ include: [join(pkgRoot, 'src/site/**/*.jsx')], exclude: [] })],
    // Bundle every dependency into the prerender chunks (not the image service, whose sharp is native): Astro writes them under <project>/dist, where pnpm's strict
    // layout hides Astro's own dependencies (clsx, ...) from Node's resolution.
    // Dev has no such chunks, and bundling CommonJS there breaks (`require is not defined`).
    vite: { plugins: [beaconModule(root, site, { watch }), astroFromBeacon], logLevel: 'warn', ...(watch ? {} : { environments: { prerender: { resolve: { noExternal: true } } } }) },
  };
}
