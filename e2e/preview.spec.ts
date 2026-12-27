/**
 * The previews of the datasets: a thumbnail each, which opens a map.
 *
 * The map specs are skipped where the browser has no WebGL2, see `area-map.spec.ts`.
 */
import { buildContainer, serveContainer } from './container.js';
import { BLANK_PNG, expect, expectInViewport, hasWebGL2, MAP_START_TIMEOUT, test } from './fixtures.js';
import type { Locator, Page } from '@playwright/test';

async function openPreview(page: Page, slug: string): Promise<Locator> {
	const group = page.locator(`h2#${slug} + .group-desc`);
	await group.getByTitle('Show on a map').click();
	const dialog = group.locator('dialog');
	await expect(dialog).toBeVisible();
	return dialog;
}

test('shows a thumbnail for every dataset', async ({ page }) => {
	await page.goto('/');
	const thumbnails = page.locator('.group-desc img');
	await expect(thumbnails).toHaveCount(await page.locator('h2').count());

	for (const thumbnail of await thumbnails.all()) {
		await thumbnail.scrollIntoViewIfNeeded();
		await expect(thumbnail).toHaveAttribute('alt', /^Map preview of ./);
		await expect.poll(() => thumbnail.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(480);
	}
});

test('loads the map and the file only after a click', { tag: '@map' }, async ({ page }) => {
	const scripts: string[] = [];
	page.on('request', (request) => {
		if (/_app\/immutable\/.*\.js$/.test(request.url())) scripts.push(request.url());
	});
	const requested = await serveContainer(page, buildContainer(BLANK_PNG));
	await page.goto('/');
	test.skip(!(await hasWebGL2(page)), 'no WebGL2, so maplibre cannot start');
	await expect(page.getByTitle('Show on a map').first()).toBeEnabled();
	const eager = scripts.length;
	expect(requested).toEqual([]);

	const dialog = await openPreview(page, 'hillshade-raster');
	await expect(dialog.locator('canvas')).toBeVisible({ timeout: MAP_START_TIMEOUT });
	await expect(dialog.getByRole('status')).toHaveCount(0, { timeout: MAP_START_TIMEOUT });
	await expect(dialog.getByRole('alert')).toHaveCount(0);
	await expectInViewport(page, dialog);

	expect(scripts.length).toBeGreaterThan(eager);
	expect(new Set(requested)).toEqual(
		new Set(['https://download.versatiles.org/hillshade-raster/hillshade-raster.versatiles']),
	);
	// Header, block index, tile index and the tile itself
	expect(requested).toHaveLength(4);

	// Closing removes the map, and opening it again reads the file again: it may have been replaced
	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.locator('canvas')).toHaveCount(0);
	await openPreview(page, 'hillshade-raster');
	await expect.poll(() => requested.length).toBe(8);
});

test('says so when the file can’t be read', { tag: '@map' }, async ({ page }) => {
	const requested: string[] = [];
	await page.route('https://download.versatiles.org/**/*.versatiles', (route) => {
		requested.push(route.request().url());
		return route.abort();
	});
	await page.goto('/');
	test.skip(!(await hasWebGL2(page)), 'no WebGL2, so maplibre cannot start');

	const dialog = await openPreview(page, 'osm-vector');
	await expect(dialog.getByRole('alert')).toHaveText('The map can’t be loaded.');
	// The dated file can't be replaced while someone looks at it
	expect(requested[0]).toBe('https://download.versatiles.org/osm-vector/osm-vector.20260105.versatiles');

	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	// Polled, because the `close` event fires a moment after the dialog is hidden
	await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('');
});

test('says so when the browser has no WebGL2', async ({ page }) => {
	await page.addInitScript(() => {
		HTMLCanvasElement.prototype.getContext = () => null;
	});
	await page.goto('/');

	const dialog = await openPreview(page, 'osm-vector');
	await expect(dialog.getByRole('alert')).toHaveText('The map can’t be loaded.');
});
