/** A tiny container for the map previews, so that no test reads a published file. */
import { brotliCompressSync } from 'node:zlib';
import type { Page } from '@playwright/test';

const HEADER_SIZE = 66;

/** Builds a VersaTiles container that holds one uncompressed PNG, the tile 0/0/0. */
export function buildContainer(png: Buffer): Buffer {
	const tileIndex = Buffer.alloc(12);
	tileIndex.writeUInt32BE(png.length, 8);
	const tileIndexBr = brotliCompressSync(tileIndex);

	const blockIndex = Buffer.alloc(33);
	blockIndex.writeBigUInt64BE(BigInt(HEADER_SIZE), 13);
	blockIndex.writeBigUInt64BE(BigInt(png.length), 21);
	blockIndex.writeUInt32BE(tileIndexBr.length, 29);
	const blockIndexBr = brotliCompressSync(blockIndex);

	const header = Buffer.alloc(HEADER_SIZE);
	header.write('versatiles_v02');
	header.writeUInt8(0x10, 14); // PNG
	header.writeBigUInt64BE(BigInt(HEADER_SIZE + png.length + tileIndexBr.length), 50);
	header.writeBigUInt64BE(BigInt(blockIndexBr.length), 58);

	return Buffer.concat([header, png, tileIndexBr, blockIndexBr]);
}

/** Answers the range requests for all published containers with `container`. Returns the requested URLs. */
export async function serveContainer(page: Page, container: Buffer): Promise<string[]> {
	const urls: string[] = [];
	await page.route('https://download.versatiles.org/**/*.versatiles', async (route) => {
		const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'range' };
		if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });

		urls.push(route.request().url());
		const [, start, end] = /^bytes=(\d+)-(\d+)$/.exec((await route.request().headerValue('range')) ?? '')!;
		return route.fulfill({
			status: 206,
			headers: {
				...headers,
				'access-control-expose-headers': 'content-range',
				'content-range': `bytes ${start}-${end}/${container.length}`,
			},
			body: container.subarray(Number(start), Number(end) + 1),
		});
	});
	return urls;
}
