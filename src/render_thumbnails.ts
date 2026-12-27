/**
 * Renders the thumbnails of the datasets from the published files. Run it again
 * when a dataset is added or its preview changes, and commit the images: the
 * updater has no browser. It needs network access.
 *
 * Usage: npm run build:thumbnails [-- <slug> …]
 */
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from '@playwright/test';
import { PREVIEWS, previewOf, type Preview } from './lib/preview/previews.js';

const DOWNLOADS = 'https://download.versatiles.org';
// The page needs an http(s) origin to load modules and workers. Requests to this
// one never leave the browser; they are answered from node_modules.
const ORIGIN = 'http://thumbnails.localhost';
const NODE_MODULES = new URL('../node_modules/', import.meta.url);
const OUTPUT = fileURLToPath(new URL('./lib/preview/thumbnails/', import.meta.url));

const SIZE = { width: 360, height: 240 };
/** Makes the images 480×320, enough for 240×160 on a high-resolution screen. */
const SCALE = 4 / 3;
const TIMEOUT = 45_000;

const CONTENT_TYPES: Record<string, string> = {
	'.css': 'text/css',
	'.js': 'text/javascript',
	'.mjs': 'text/javascript',
	'.wasm': 'application/wasm',
};

const slugs = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PREVIEWS);
mkdirSync(OUTPUT, { recursive: true });
const browser = await chromium.launch();
try {
	await Promise.all(slugs.map((slug) => render(browser, slug)));
} finally {
	await browser.close();
}

async function render(browser: Browser, slug: string): Promise<void> {
	const preview = previewOf(slug);
	if (!preview) throw new Error(`There is no preview for "${slug}" in src/lib/preview/previews.ts`);

	const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: SCALE });
	const failed = new Promise<never>((_, reject) =>
		page.once('pageerror', (error) => reject(new Error(`${slug}: ${error.message}`, { cause: error }))),
	);

	await page.route(`${ORIGIN}/**`, async (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === '/') return route.fulfill({ contentType: 'text/html', body: html(slug, preview) });
		const contentType = CONTENT_TYPES[extname(path)];
		if (!contentType) return route.fulfill({ status: 404 });
		return route.fulfill({ contentType, body: await readFile(new URL('.' + path, NODE_MODULES)) });
	});

	const ready = async () => {
		await page.goto(ORIGIN);
		await page.waitForFunction(() => document.title === 'ready', undefined, { timeout: TIMEOUT });
	};
	await Promise.race([ready(), failed]);
	await page.screenshot({ path: `${OUTPUT}${slug}.jpg`, type: 'jpeg', quality: 80 });
	await page.close();
	console.log(`Rendered ${slug}.jpg`);
}

function html(slug: string, { background, center, zoom, style }: Preview): string {
	const options = { center, zoom, style: style(`versatiles://${DOWNLOADS}/${slug}/${slug}.versatiles`) };
	return `<!doctype html>
<link rel="stylesheet" href="/maplibre-gl/dist/maplibre-gl.css">
<style>body { margin: 0 } #map { width: 100vw; height: 100vh; background: ${background ?? 'none'} }</style>
<script type="importmap">
	{ "imports": { "brotli-dec-wasm/web": "/brotli-dec-wasm/pkg/brotli_dec_wasm.js" } }
</script>
<div id="map"></div>
<script type="module">
	import { addProtocol, Map } from '/maplibre-gl/dist/maplibre-gl.mjs';
	import { createProtocol } from '/@versatiles/container/dist/browser.js';
	addProtocol('versatiles', createProtocol());
	const map = new Map({
		container: 'map',
		attributionControl: false,
		fadeDuration: 0,
		...${JSON.stringify(options).replaceAll('<', '\\u003c')}
	});
	map.on('error', ({ error }) => { throw error; });
	map.once('idle', () => { document.title = 'ready'; });
</script>`;
}
