<script lang="ts">
	import type { Map } from 'maplibre-gl';
	import type { PageFileData } from '../data.js';
	import { onMount } from 'svelte';

	let { slug, title, file, thumbnail }: { slug: string; title: string; file: PageFileData; thumbnail: string } =
		$props();

	/** Disabled until hydrated, so that no click is lost; see `ConvertHelper.svelte`. */
	let hydrated = $state(false);
	onMount(() => (hydrated = true));

	let status: 'closed' | 'loading' | 'ready' | 'failed' = $state('closed');

	/** MapLibre, the styles and the container reader. Loaded with the first map only. */
	let modules = $state.raw<Awaited<ReturnType<typeof loadModules>>>();

	let dialog: HTMLDialogElement;
	let removeMap: (() => void) | undefined;

	async function loadModules() {
		const [{ BasicMap }, { createProtocol }, { previewOf }] = await Promise.all([
			import('@versatiles/svelte'),
			import('@versatiles/container/browser'),
			import('./previews.js'),
		]);
		return { BasicMap, createProtocol, preview: previewOf(slug)! };
	}

	async function open() {
		status = 'loading';
		pressedOnBackdrop = false;
		dialog.showModal();
		document.body.style.overflow = 'hidden';

		try {
			// Without it, MapLibre throws where it can't be caught
			if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL2 is not available');
			modules ??= await loadModules();
		} catch (error) {
			console.error(error);
			fail();
		}
	}

	function fail() {
		if (status === 'loading') status = 'failed';
	}

	function onMapInit(map: Map, maplibre: typeof import('maplibre-gl')) {
		const { createProtocol, preview } = modules!;

		// A new protocol for every map: it remembers the containers it has opened,
		// and a file may have been replaced since the last time.
		maplibre.addProtocol('versatiles', createProtocol());
		removeMap = () => {
			map.remove();
			maplibre.removeProtocol('versatiles');
		};

		map.addControl(new maplibre.NavigationControl({ showCompass: false }));

		// Only a file that can't be opened leaves the map empty. A missing icon or a
		// single tile that failed doesn't.
		let opened = false;
		map.on('sourcedata', (event) => {
			if (event.sourceDataType === 'metadata') opened = true;
		});
		map.on('error', (event) => {
			console.error(event.error);
			if (!opened && 'sourceId' in event) fail();
		});
		map.once('idle', () => {
			if (status === 'loading') status = 'ready';
		});

		map.setStyle(preview.style(`versatiles://https://download.versatiles.org${file.url}`));
	}

	/** Covers every way to close the dialog, including Esc. */
	function onDialogClose() {
		document.body.style.overflow = '';
		removeMap?.();
		removeMap = undefined;
		status = 'closed';
	}

	/** Panning the map often ends outside the dialog, which must not close it; see `ConvertHelper.svelte`. */
	let pressedOnBackdrop = false;

	function onpointerdown(event: PointerEvent) {
		pressedOnBackdrop = event.target === dialog;
	}

	function onclick(event: MouseEvent) {
		if (pressedOnBackdrop && event.target === dialog) dialog.close();
	}
</script>

<button class="thumbnail" onclick={open} disabled={!hydrated} title="Show on a map">
	<img src={thumbnail} alt="Map preview of {title}" width="240" height="160" loading="lazy" />
</button>

<dialog class="preview" bind:this={dialog} {onpointerdown} {onclick} onclose={onDialogClose}>
	<div class="content">
		<div class="header">
			<strong>{title}</strong>
			<button class="close" onclick={() => dialog.close()} aria-label="Close">&#x2715;</button>
		</div>
		<div class="map" style:background={modules?.preview.background}>
			{#if status !== 'closed' && modules}
				<modules.BasicMap
					emptyStyle
					mapOptions={{ center: modules.preview.center, zoom: modules.preview.zoom }}
					{onMapInit}
				/>
			{/if}
			{#if status === 'loading'}
				<p class="message" role="status">Loading the map …</p>
			{:else if status === 'failed'}
				<p class="message" role="alert">The map can’t be loaded.</p>
			{/if}
		</div>
	</div>
</dialog>

<style>
	.thumbnail {
		display: block;
		flex: none;
		padding: 0;
		border: 1px solid #333;
		border-radius: 6px;
		overflow: hidden;
		background: #111;
		cursor: pointer;

		&:hover:enabled {
			border-color: #aaa;
		}

		&:disabled {
			cursor: default;
		}

		img {
			display: block;
		}
	}

	.preview {
		width: 70rem;
		max-width: 90vw;
		height: 80dvh;
		max-height: 90dvh;
		box-sizing: border-box;
		padding: 0;
		border: 1px solid #333;
		border-radius: 8px;
		background: #1a1a1a;
		color: #ccc;
		overflow: hidden;

		&::backdrop {
			background: rgba(0, 0, 0, 0.7);
		}
	}

	.content {
		display: flex;
		flex-direction: column;
		height: 100%;
	}

	.header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5em 0.8em;

		strong {
			color: #fff;
		}
	}

	.close {
		background: none;
		border: none;
		color: #ccc;
		font-size: 1em;
		cursor: pointer;
		padding: 0.2em 0.4em;

		&:hover {
			color: #fff;
		}
	}

	.map {
		position: relative;
		flex: 1 1 auto;
		min-height: 0;
	}

	.message {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		background: #1a1a1a;
	}

	@media (max-width: 44rem) {
		.preview {
			width: 100%;
			max-width: 100%;
			height: 100dvh;
			max-height: 100dvh;
			border: none;
			border-radius: 0;
		}
	}
</style>
