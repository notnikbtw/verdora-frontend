import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import {
  canonicalUrl,
  getPageSeo,
  getSeoTags,
  PRIVATE_PATHS,
  PUBLIC_PAGES,
} from '../src/config/seo.config.ts';

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    character =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        character
      ]!
  );
const MARKER = '<!-- page-seo -->';
const METADATA_BLOCK = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/;

const renderHead = (...args: Parameters<typeof getSeoTags>) => {
  const tags = getSeoTags(...args).map(({ tag, attrs, text }) => {
    const attributes = Object.entries(attrs ?? {})
      .map(([key, value]) => ` ${key}="${escapeHtml(value)}"`)
      .join('');
    return `<${tag} data-seo${attributes}>${text === undefined ? '' : `${escapeHtml(text)}</${tag}>`}`;
  });
  return ['<!-- seo:start -->', ...tags, '<!-- seo:end -->'].join('\n    ');
};

export const seoPlugin = (siteUrl: string): Plugin => {
  let outDir: string;
  let build = false;
  return {
    name: 'verdora-seo',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      build = config.command === 'build' && !config.build.watch;
    },
    transformIndexHtml(html) {
      return html.replace(MARKER, () =>
        renderHead(PUBLIC_PAGES['/'], '/', siteUrl)
      );
    },
    async writeBundle() {
      if (!build) return;
      const html = await readFile(join(outDir, 'index.html'), 'utf8');
      if (!METADATA_BLOCK.test(html))
        throw new Error('Missing SEO block in build HTML');
      const pages = new Map(Object.entries(PUBLIC_PAGES));
      const outputPages = new Map([
        ...pages,
        ...PRIVATE_PATHS.map(path => [path, getPageSeo(path)] as const),
      ]);
      for (const [path, page] of outputPages) {
        if (path === '/') continue;
        const folder = join(outDir, path.slice(1));
        await mkdir(folder, { recursive: true });
        await writeFile(
          join(folder, 'index.html'),
          html.replace(METADATA_BLOCK, () => renderHead(page, path, siteUrl))
        );
      }

      const locations = [...pages.keys()].map(
        path =>
          `  <url><loc>${escapeHtml(canonicalUrl(path, siteUrl))}</loc></url>`
      );
      await writeFile(
        join(outDir, 'sitemap.xml'),
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...locations,
          '</urlset>',
          '',
        ].join('\n')
      );
    },
  };
};
