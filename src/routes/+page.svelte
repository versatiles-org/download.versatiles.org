<script lang="ts">
	import type { PageData } from './$types.js';
	import ConvertHelper from '#lib/ConvertHelper.svelte';
	import MapPreview from '#lib/preview/MapPreview.svelte';
	import { thumbnailOf } from '#lib/preview/thumbnails.js';

	let { data }: { data: PageData } = $props();

	const groups = $derived(
		data.fileGroups.map((group) => ({
			...group,
			thumbnail: thumbnailOf(group.slug),
			// The newest dated file, if there is one: it is never replaced, unlike the latest file
			previewFile: group.olderFiles[0] ?? group.latestFile,
		})),
	);
</script>

<svelte:head>
	<meta charset="utf-8" />
	<title>VersaTiles - Download</title>
	<meta name="viewport" content="width=device-width" />
	<meta
		name="description"
		content="Download open map data as VersaTiles containers — OpenStreetMap, satellite imagery, elevation, landcover, hillshading, and bathymetry."
	/>
	<meta property="og:title" content="VersaTiles Downloads" />
	<meta
		property="og:description"
		content="Download open map data as VersaTiles containers — OpenStreetMap, satellite imagery, elevation, landcover, hillshading, and bathymetry."
	/>
	<meta property="og:type" content="website" />

	<link
		rel="shortcut icon"
		sizes="16x16 24x24 32x32 48x48 64x64"
		href="https://versatiles.org/assets/logo/favicon.ico"
	/>
	<link rel="icon" type="image/png" href="https://versatiles.org/assets/logo/versatiles.32.png" sizes="32x32" />
	<link rel="icon" type="image/png" href="https://versatiles.org/assets/logo/versatiles.48.png" sizes="48x48" />
	<link rel="icon" type="image/png" href="https://versatiles.org/assets/logo/versatiles.64.png" sizes="64x64" />
	<link rel="icon" type="image/png" href="https://versatiles.org/assets/logo/versatiles.96.png" sizes="96x96" />

	{#each data.fileGroups as group}
		{#if group.olderFiles.length > 0}
			<link
				rel="alternate"
				type="application/rss+xml"
				title="Versatiles data releases: {group.slug}"
				href="/{group.slug}/feed.xml"
			/>
		{/if}
	{/each}
</svelte:head>

<main>
	<div style="width: min(50rem, 90%); margin: auto">
		<p style="text-align: center; margin: 0">
			<img width="25%" src="https://versatiles.org/assets/logo/versatiles.svg" alt="VersaTiles logo" />
		</p>
		<h1><a href="https://versatiles.org/">VersaTiles</a> Downloads</h1>
		<header class="small">
			<p>
				All files are
				<a href="https://github.com/versatiles-org/versatiles-spec/blob/main/v02/readme.md">
					VersaTiles v02 containers
				</a>. Please use this download service only to download these files.
			</p>
		</header>

		{#each groups as group}
			<h2 id={group.slug}>
				<a href="#{group.slug}" class="anchor">#</a>{group.title}
				<span class="tile-type {group.tileType}">{group.tileType}</span>
			</h2>
			<div class={['group-desc', { 'with-preview': group.thumbnail }]}>
				{#if group.thumbnail && group.previewFile}
					<MapPreview slug={group.slug} title={group.title} file={group.previewFile} thumbnail={group.thumbnail} />
				{/if}
				<div class="small desc-text">
					{@html group.desc.join('<br>')}
					<p class="group-links small">
						<!-- rel="external": served straight from R2 (via the Worker) in
						     production, so no SvelteKit route exists. Tells the prerender
						     crawler not to follow them and emit spurious 404 logs. -->
						<a rel="external" href="/{group.slug}/urllist.tsv">URL list</a>
						<a href="/{group.slug}/feed.xml">RSS</a>
					</p>
				</div>
			</div>

			{#if group.latestFile}
				<div class="row">
					<a rel="external" href={group.latestFile.url}>{group.latestFile.filename}</a>
					<a rel="external" href="{group.latestFile.url}.md5" class="small">md5</a>
					<a rel="external" href="{group.latestFile.url}.sha256" class="small">sha256</a>
					<a rel="external" href={group.latestFile.url}>{group.latestFile.sizeString}</a>
					<ConvertHelper file={group.latestFile} />
				</div>
			{/if}
			{#if group.olderFiles.length > 0}
				<details>
					<summary class="small">Show all versions</summary>
					{#each group.olderFiles as file}
						<div class="row">
							<a rel="external" href={file.url}>{file.filename}</a>
							<a rel="external" href="{file.url}.md5" class="small">md5</a>
							<a rel="external" href="{file.url}.sha256" class="small">sha256</a>
							<a rel="external" href={file.url}>{file.sizeString}</a>
							<ConvertHelper {file} />
						</div>
					{/each}
				</details>
			{/if}
		{/each}
	</div>
</main>

<footer>
	<a href="https://versatiles.org/donate/">Please support VersaTiles</a> ·
	<a href="https://github.com/versatiles-org/download.versatiles.org/blob/main/src/routes/+page.svelte">
		Improve this page on GitHub
	</a>
</footer>

<style>
	:global(body) {
		background: #080808;
		color: #ccc;
		margin: 0;
		padding: 0;
		font-family:
			system-ui,
			-apple-system,
			'Segoe UI',
			Roboto,
			'Helvetica Neue',
			Arial,
			sans-serif;
		font-weight: 500;
		font-size: min(1.2rem, 5vmin);
		line-height: 1.3;
		color-scheme: dark;
	}

	:global(a) {
		color: #eee;
		text-decoration: none;

		&:hover {
			text-decoration: underline;
		}
	}

	main {
		padding: 1rem 0 5rem;
		overflow-x: hidden;
	}

	summary,
	.small {
		opacity: 0.5;
		font-size: 0.8em;
	}

	summary,
	header,
	.group-desc {
		margin: 1em 0;
		text-align: center;
	}

	/* Description links come from {@html}, so they need :global. Underlined because
	   the dimmed description makes their colour alone indistinguishable from the text. */
	.desc-text > :global(a) {
		text-decoration: underline;
	}

	.with-preview {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.2em;

		.desc-text {
			flex: 0 1 26rem;
			text-align: left;
		}

		.group-links {
			justify-content: flex-start;
		}
	}

	@media (max-width: 40rem) {
		.with-preview {
			flex-direction: column;

			.desc-text {
				flex: none;
				text-align: center;
			}

			.group-links {
				justify-content: center;
			}
		}
	}

	.group-desc,
	header,
	h1,
	h2 {
		text-align: center;
		font-weight: normal;
	}

	h2 {
		margin: 5em 0 0.5em;

		.anchor {
			opacity: 0;
			font-size: 0.6em;
			margin-right: 0.4em;
			vertical-align: middle;
			transition: opacity 0.2s;
		}

		&:hover .anchor {
			opacity: 0.5;
		}
	}

	.tile-type {
		display: inline-block;
		font-size: 0.45em;
		font-weight: 500;
		padding: 0.15em 0.5em;
		border-radius: 0.3em;
		vertical-align: middle;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.tile-type.vector {
		background-color: #2a5a3a;
		color: #8fd4a4;
	}

	.tile-type.raster {
		background-color: #4a3a2a;
		color: #d4a88f;
	}

	.row {
		margin: 0 auto;
		padding: 0.1em max(0px, calc(50% - 300px));
		display: grid;
		grid-template-columns: 1fr auto auto 5em auto;
		column-gap: 0.8em;
		background-color: #111;
		text-decoration: none;
		align-items: center;

		& > :nth-child(4) {
			text-align: right;
		}

		&:hover {
			background-color: #333;
			text-decoration: none;
		}

		.small {
			opacity: 0.4;
			font-size: 0.8em;
			font-weight: normal;
		}
	}

	.group-links {
		text-align: center;
		margin-top: 0.5em;
		display: flex;
		justify-content: center;
		gap: 1.5em;
	}

	footer {
		margin: 10em 0 0;
		text-align: right;
		opacity: 0.4;
		font-size: 0.8em;
		padding: 0.5em;
	}

	@media (max-width: 500px) {
		.row {
			grid-template-columns: 1fr 5em auto;

			/*
			 * On phones the row breaks out of the page's reading column so its
			 * highlight reaches the screen edges rather than stopping at the 5%
			 * gutter; that gutter becomes padding instead. Wider screens keep the
			 * centred column, where a full-bleed highlight would be far too wide.
			 * `main` clips horizontally, so 100vw cannot introduce a scrollbar.
			 */
			width: 100vw;
			margin-inline: calc(50% - 50vw);
			padding-inline: 1em;

			& > :nth-child(2),
			& > :nth-child(3) {
				display: none;
			}
		}
	}
</style>
