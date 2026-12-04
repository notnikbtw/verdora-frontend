import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import {
  canonicalUrl,
  getPageSeo,
  getProductSeo,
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

type Product = {
  productId: number;
  name: string;
  description?: unknown;
  imageUrl?: unknown;
};

const isProduct = (value: unknown): value is Product => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<Product>;
  return (
    typeof item.productId === 'number' &&
    Number.isSafeInteger(item.productId) &&
    item.productId > 0 &&
    typeof item.name === 'string' &&
    Boolean(item.name.trim())
  );
};

const CATALOG_REQUEST_TIMEOUT_MS = 30_000;
const CATALOG_PAGE_LIMIT = 100;

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'catalog unavailable';

// Fetch the public catalog page by page in a stable order. Each request has its
// own timeout (the backend may be cold-starting), and products from pages that
// loaded before a failure are kept.
const loadProducts = async (apiUrl: string) => {
  const products = new Map<number, Product>();
  const result = (warning?: string) => ({
    products: [...products.values()],
    warning,
  });
  for (let page = 0; page < CATALOG_PAGE_LIMIT; page++) {
    try {
      const url = new URL(`${apiUrl.replace(/\/+$/, '')}/products`);
      url.search = new URLSearchParams({
        page: String(page),
        size: '100',
        sort: 'id,asc',
      }).toString();
      const response = await fetch(url, {
        signal: AbortSignal.timeout(CATALOG_REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`Catalog HTTP ${response.status}`);
      const { data } = (await response.json()) as {
        data?: { content?: unknown; totalPages?: number };
      };
      if (
        !Array.isArray(data?.content) ||
        typeof data.totalPages !== 'number' ||
        !Number.isInteger(data.totalPages) ||
        data.totalPages < 0
      ) {
        throw new Error('Unexpected catalog pagination');
      }
      for (const product of data.content) {
        if (isProduct(product)) products.set(product.productId, product);
      }
      if (page + 1 >= data.totalPages) return result();
    } catch (error) {
      return result(
        `catalog page ${page + 1} failed (${errorMessage(error)}); kept ${products.size} products from earlier pages`
      );
    }
  }
  return result(
    `catalog exceeds ${CATALOG_PAGE_LIMIT} pages; kept the first ${products.size} products`
  );
};

export const seoPlugin = (siteUrl: string, productApiUrl?: string): Plugin => {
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
      if (productApiUrl) {
        const { products, warning } = await loadProducts(productApiUrl);
        for (const product of products) {
          pages.set(`/products/${product.productId}`, getProductSeo(product));
        }
        if (warning) this.warn(`Product previews incomplete: ${warning}`);
      }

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
