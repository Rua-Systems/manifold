<script lang="ts">
	import DashboardCard from '#lib/components/Dashboard/DashboardCard.svelte';
	import DashboardTile from '#lib/components/Dashboard/DashboardTile.svelte';
	import PageShell from '#lib/components/PageShell/PageShell.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { getPalette } from '#lib/state/palette.svelte.ts';
	import { formatBytes } from '#lib/utils/format.ts';
	import { localizedHref } from '#lib/utils/navigation.ts';
	import { relativeTime } from '#lib/utils/time.ts';
	import FilePlus from '@lucide/svelte/icons/file-plus';
	import Search from '@lucide/svelte/icons/search';
	import Upload from '@lucide/svelte/icons/upload';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const palette = getPalette();

	// The layout is fixed: each known card has its own place, so nothing moves with the numbers and
	// no hole opens beside a short card. The cards arrive in reading order, so the keyboard and a
	// screen reader meet them in the order they are seen. A card of a new module comes after them,
	// a third of the row wide, until the layout gives it a place.
	const PLACED = [
		'activity',
		'storage',
		'heat',
		'files',
		'recent',
		'access',
		'map',
		'memory',
		'services'
	];

	function place(id: string): number {
		const index = PLACED.indexOf(id);
		if (index === -1) {
			return PLACED.length;
		}
		return index;
	}

	const cards = $derived(
		[...data.dashboard.cards].sort((first, second) => place(first.id) - place(second.id))
	);
	const locale = $derived(getLocale());
	const server = $derived(data.dashboard.server);
	/** In UTC, so the server's text and the browser's agree whatever their time zones. */
	const measured = $derived(
		new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'UTC' }).format(
			data.dashboard.generatedAt
		)
	);
</script>

<PageShell
	title={m.dashboard_title()}
	sigil={m.dashboard_sigil()}
	metaDescription={m.dashboard_meta_description()}
	wide
>
	{#snippet meta()}
		<span>{m.dashboard_server_version({ version: server.version })}</span>
		<span>
			{m.dashboard_server_started({
				time: relativeTime(server.startedAt, locale, data.dashboard.generatedAt)
			})}
		</span>
		<span>
			{m.dashboard_server_memory({ size: formatBytes(server.memoryBytes, locale) })}
		</span>
		<span>{m.dashboard_measured({ time: `${measured} UTC` })}</span>
	{/snippet}
	{#snippet actions()}
		<a class="quick" href={localizedHref('/notes/new')}>
			<FilePlus size={16} strokeWidth={1.5} aria-hidden="true" />
			{m.dashboard_quick_note()}
		</a>
		<a class="quick" href={localizedHref('/files')}>
			<Upload size={16} strokeWidth={1.5} aria-hidden="true" />
			{m.dashboard_quick_file()}
		</a>
		<button type="button" class="quick" aria-haspopup="dialog" onclick={() => palette.show()}>
			<Search size={16} strokeWidth={1.5} aria-hidden="true" />
			{m.dashboard_quick_search()}
		</button>
	{/snippet}
	<div class="layout">
		<ul class="tiles" aria-label={m.dashboard_tiles()}>
			{#each data.dashboard.tiles as tile (tile.id)}
				<li><DashboardTile {tile} /></li>
			{/each}
		</ul>
		<div class="cards">
			{#each cards as card (card.id)}
				<div class="cell" data-card={card.id}>
					<DashboardCard {card} now={data.dashboard.generatedAt} />
				</div>
			{/each}
		</div>
	</div>
</PageShell>

<style lang="scss">
	@use '../../../styles/forms' as forms;

	$gap: 0.75rem;
	$cards: activity, storage, heat, files, recent, access, map, memory, services;

	.quick {
		@include forms.framedButton;
		gap: 0.5rem;
		text-decoration: none;
	}

	// The columns follow the width the page leaves, which the sidebar changes, not the window.
	.layout {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: $gap;
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: $gap;
		margin: 0;
		padding: 0;
		list-style: none;

		// In two columns an odd last tile takes the row, so no hole is left beside it.
		> li:last-child:nth-child(odd) {
			grid-column: 1 / -1;
		}
	}

	.cards {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: $gap;
	}

	@container (min-width: 40rem) {
		.tiles {
			grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));

			> li:last-child:nth-child(odd) {
				grid-column: auto;
			}
		}

		// Two columns, in the order the cards are read: activity across, storage beside the grid
		// of days and the files, which together are about as tall as it is, then pairs.
		.cards {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			grid-template-areas:
				'activity activity'
				'storage heat'
				'storage files'
				'recent access'
				'map memory'
				'services services';
		}

		@each $card in $cards {
			.cell[data-card='#{$card}'] {
				grid-area: $card;
			}
		}
	}

	// Twelve columns: activity beside storage, which is tall enough to stand beside the grid of
	// days and the files as well; then three cards a row, and the shortcuts beside the memories.
	@container (min-width: 58rem) {
		.cards {
			grid-template-columns: repeat(12, minmax(0, 1fr));
			grid-template-areas:
				'activity activity activity activity activity activity activity activity storage storage storage storage'
				'heat heat heat heat heat files files files storage storage storage storage'
				'recent recent recent recent access access access access map map map map'
				'memory memory memory memory services services services services services services services services';
		}

		.cell:not(
			[data-card='activity'],
			[data-card='storage'],
			[data-card='heat'],
			[data-card='files'],
			[data-card='recent'],
			[data-card='access'],
			[data-card='map'],
			[data-card='memory'],
			[data-card='services']
		) {
			grid-column: span 4;
		}
	}
</style>
