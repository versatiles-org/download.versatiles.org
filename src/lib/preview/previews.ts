/**
 * How the preview of each dataset looks: its style and where the map starts.
 *
 * Both the thumbnails (`src/render_thumbnails.ts`) and the interactive map use
 * this table. A preview shows only what is in the file, without a basemap. A
 * dataset without an entry is listed without a preview.
 *
 * This module pulls in the whole style library, so the page must only import it
 * dynamically.
 */
import { osm, satellite } from '@versatiles/style';
import type {
	ExpressionFilterSpecification,
	LayerSpecification,
	SourceSpecification,
	StyleSpecification,
} from 'maplibre-gl';

export interface Preview {
	/** Longitude and latitude. */
	center: [number, number];
	zoom: number;
	/**
	 * CSS background behind the map, for a style without a background layer. It
	 * stays still when the map moves.
	 */
	background?: string;
	/**
	 * Builds the style. `source` is the URL of the container with the protocol of
	 * `@versatiles/container` in front: `versatiles://https://…/x.versatiles`.
	 */
	style: (source: string) => StyleSpecification;
}

/** Serves the fonts and icons. */
const ASSETS = 'https://tiles.versatiles.org';

/** Name of the only source in the styles defined here. */
const SOURCE = 'dataset';

/** Shows where the tiles are transparent or have no data. */
const CHECKERBOARD = 'repeating-conic-gradient(#8c8c8c 0 25%, #a6a6a6 0 50%) 0 0 / 16px 16px';

/** Innsbruck: a town in a valley with fields, between forests and bare mountains. */
const INNSBRUCK = { center: [11.4, 47.265], zoom: 10 } satisfies Partial<Preview>;

/** The Canary Islands, where the sea floor drops quickly from the coast. */
const CANARY_ISLANDS = { center: [-17, 29], zoom: 5 } satisfies Partial<Preview>;

/** All previews, by the slug of the dataset. */
export const PREVIEWS: Readonly<Record<string, Preview>> = {
	'osm-vector': {
		...INNSBRUCK,
		style: (source) => osm({ urls: { base: ASSETS, osm: source } }),
	},
	'satellite-raster': {
		...INNSBRUCK,
		style: (source) => satellite({ urls: { base: ASSETS, satellite: source }, osmOverlay: false }),
	},
	'elevation-raster': {
		...INNSBRUCK,
		style: (source) =>
			styleOf('#ddd', { type: 'raster-dem', url: source, tileSize: 512, encoding: 'terrarium' }, [
				// Coloured by height, because the shading alone looks like the hillshade datasets
				{
					id: 'heights',
					type: 'color-relief',
					source: SOURCE,
					paint: {
						'color-relief-color': [
							'interpolate',
							['linear'],
							['elevation'],
							-100,
							'#3f7f86',
							0,
							'#5f9e6e',
							500,
							'#a9c477',
							1000,
							'#ecd98b',
							2000,
							'#c98f55',
							3000,
							'#9a7468',
							4500,
							'#ffffff',
						],
					},
				},
				{ id: 'hillshade', type: 'hillshade', source: SOURCE, paint: { 'hillshade-exaggeration': 0.3 } },
			]),
	},
	'contour-vector': {
		...INNSBRUCK,
		style: (source) =>
			styleOf('#f6f1e7', { type: 'vector', url: source }, [
				{
					id: 'contours',
					type: 'line',
					source: SOURCE,
					'source-layer': 'contours',
					paint: {
						'line-color': '#7a4a20',
						// `level` is 1 for major lines and 0 for minor ones
						'line-opacity': ['case', ['>=', ['get', 'level'], 1], 0.9, 0.5],
						'line-width': ['case', ['>=', ['get', 'level'], 1], 1.1, 0.6],
					},
				},
				contourLabels('minor', ['<', ['get', 'level'], 1], 9, 'noto_sans_regular'),
				// Last, because MapLibre places the labels of the topmost layer first
				contourLabels('major', ['>=', ['get', 'level'], 1], 11, 'noto_sans_bold'),
			]),
	},
	'hillshade-raster': {
		...INNSBRUCK,
		background: CHECKERBOARD,
		style: (source) =>
			styleOf(null, { type: 'raster', url: source, tileSize: 512 }, [
				{ id: 'hillshade', type: 'raster', source: SOURCE },
			]),
	},
	'landcover-vector': {
		...INNSBRUCK,
		// The sea is a hole in the data
		background: CHECKERBOARD,
		style: (source) =>
			styleOf(null, { type: 'vector', url: source }, [
				{
					id: 'landcover',
					type: 'fill',
					source: SOURCE,
					'source-layer': 'landcover',
					paint: {
						'fill-antialias': false,
						'fill-color': [
							'match',
							['get', 'kind'],
							'forest',
							'#5b9a55',
							'farmland',
							'#e6d9a2',
							'residential',
							'#c97b6b',
							'bare_rock',
							'#b9b3a8',
							'heath',
							'#a9b98a',
							'scrub',
							'#9bb56b',
							'grassland',
							'#bfdc8c',
							'marsh',
							'#7fb8a4',
							'swamp',
							'#4f9a86',
							'glacier',
							'#ffffff',
							'water',
							'#6aa5d8',
							'#888888',
						],
					},
				},
			]),
	},
	'hillshade-vector': {
		...INNSBRUCK,
		background: CHECKERBOARD,
		style: (source) =>
			styleOf(null, { type: 'vector', url: source }, [
				{
					id: 'hillshade',
					type: 'fill',
					source: SOURCE,
					'source-layer': 'hillshade',
					paint: {
						'fill-antialias': false,
						'fill-color': ['match', ['get', 'shade'], 'dark', '#000', '#fff'],
						'fill-opacity': 0.3,
					},
				},
			]),
	},
	'bathymetry-vector': {
		...CANARY_ISLANDS,
		background: CHECKERBOARD,
		style: (source) =>
			styleOf(null, { type: 'vector', url: source }, [
				{
					id: 'bathymetry',
					type: 'fill',
					source: SOURCE,
					'source-layer': 'bathymetry',
					paint: {
						'fill-antialias': false,
						'fill-color': [
							'interpolate',
							['linear'],
							['get', 'min_depth'],
							0,
							'#c6e6f5',
							200,
							'#92c9e6',
							2000,
							'#4a8fc4',
							5000,
							'#1c4f8f',
							9000,
							'#08204a',
						],
					},
				},
			]),
	},
};

/** The preview of the dataset with this slug, or undefined if it has none. */
export function previewOf(slug: string): Preview | undefined {
	return Object.hasOwn(PREVIEWS, slug) ? PREVIEWS[slug] : undefined;
}

/** A style with one source over a plain background, or over none, if `background` is null. */
function styleOf(
	background: string | null,
	source: SourceSpecification,
	layers: LayerSpecification[],
): StyleSpecification {
	if (background !== null) {
		layers = [{ id: 'background', type: 'background', paint: { 'background-color': background } }, ...layers];
	}
	return {
		version: 8,
		glyphs: `${ASSETS}/assets/glyphs/{fontstack}/{range}.pbf`,
		sources: { [SOURCE]: source },
		layers,
	};
}

/** Heights in metres along the contour lines that match `filter`. */
function contourLabels(
	name: string,
	filter: ExpressionFilterSpecification,
	size: number,
	font: string,
): LayerSpecification {
	return {
		id: `contour-labels-${name}`,
		type: 'symbol',
		source: SOURCE,
		'source-layer': 'contours',
		filter,
		layout: {
			'symbol-placement': 'line',
			'symbol-spacing': 150,
			'text-field': ['concat', ['to-string', ['get', 'ele']], ' m'],
			'text-font': [font],
			'text-size': size,
			// The lines are jagged, so allow sharper bends than MapLibre's default of 45°
			'text-max-angle': 60,
		},
		paint: { 'text-color': '#5c3614', 'text-halo-color': '#f6f1e7', 'text-halo-width': 1.5 },
	};
}
