import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DATASETS } from '../file/datasets.js';
import { PREVIEWS, previewOf } from './previews.js';

const SOURCE = 'versatiles://https://example.org/x.versatiles';

describe('PREVIEWS', () => {
	it('has only published datasets', () => {
		expect(Object.keys(DATASETS)).toEqual(expect.arrayContaining(Object.keys(PREVIEWS)));
	});

	// `npm run build:thumbnails` renders the missing ones
	it('has a thumbnail for every preview, and no other', () => {
		const thumbnails = readdirSync(new URL('./thumbnails/', import.meta.url));
		expect(thumbnails.sort()).toEqual(
			Object.keys(PREVIEWS)
				.map((slug) => `${slug}.jpg`)
				.sort(),
		);
	});

	it.each(Object.entries(PREVIEWS))('%s shows only the dataset itself', (_slug, preview) => {
		const { sources, layers } = preview.style(SOURCE);

		expect(Object.values(sources)).toEqual([expect.objectContaining({ url: SOURCE })]);
		expect(layers.some((layer) => 'source' in layer)).toBe(true);
		// Exactly one of the two: a background layer would hide the one behind the map
		expect(layers.some((layer) => layer.type === 'background')).toBe(preview.background === undefined);
	});
});

describe('previewOf', () => {
	it('returns undefined for a dataset without a preview', () => {
		expect(previewOf('osm-vector')).toBe(PREVIEWS['osm-vector']);
		expect(previewOf('unknown')).toBeUndefined();
		expect(previewOf('toString')).toBeUndefined();
	});
});
