/**
 * The thumbnails of the previews. Kept apart from `previews.ts`, which would
 * pull the style library into the first load of the page.
 */
const FILES = import.meta.glob<string>('./thumbnails/*.jpg', { eager: true, query: '?url', import: 'default' });

/** URL of the thumbnail of the dataset with this slug, or undefined if it has no preview. */
export function thumbnailOf(slug: string): string | undefined {
	return FILES[`./thumbnails/${slug}.jpg`];
}
