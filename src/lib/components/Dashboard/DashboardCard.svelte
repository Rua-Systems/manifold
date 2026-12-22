<script lang="ts">
	import BarList from '#lib/components/charts/BarList.svelte';
	import DayChart from '#lib/components/charts/DayChart.svelte';
	import DonutChart from '#lib/components/charts/DonutChart.svelte';
	import HeatGrid from '#lib/components/charts/HeatGrid.svelte';
	import Meter from '#lib/components/charts/Meter.svelte';
	import MiniMap from '#lib/components/charts/MiniMap.svelte';
	import SeriesChart from '#lib/components/charts/SeriesChart.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { DashboardCard } from '#lib/types/dashboard.ts';
	import type { AppPath } from '#lib/types/navigation.ts';
	import { localizedHref } from '#lib/utils/navigation.ts';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import LinkList from './LinkList.svelte';
	import NoticeList from './NoticeList.svelte';
	import StatGrid from './StatGrid.svelte';

	interface Props {
		card: DashboardCard;
		now: Date;
	}

	let { card, now }: Props = $props();
</script>

<section class="card" aria-labelledby="dashboard-{card.id}">
	<header>
		<h2 id="dashboard-{card.id}">{card.title}</h2>
		{#if card.href !== undefined}
			<a
				href={localizedHref(card.href as AppPath)}
				aria-label={m.dashboard_open({ title: card.title })}
				title={m.dashboard_open({ title: card.title })}
			>
				<ArrowUpRight size={16} strokeWidth={1.5} />
			</a>
		{/if}
	</header>
	{#each card.blocks as block, index (index)}
		{#if block.kind === 'stats'}
			<StatGrid stats={block.stats} />
		{:else if block.kind === 'days'}
			<DayChart id="{card.id}-{block.id}" title={block.title} days={block.days} />
		{:else if block.kind === 'series'}
			<SeriesChart
				id="{card.id}-{block.id}"
				title={block.title}
				series={block.series}
				unit={block.unit}
				empty={block.empty}
			/>
		{:else if block.kind === 'heat'}
			<HeatGrid id="{card.id}-{block.id}" title={block.title} days={block.days} />
		{:else if block.kind === 'parts'}
			<DonutChart
				id="{card.id}-{block.id}"
				title={block.title}
				parts={block.parts}
				unit={block.unit}
				empty={block.empty}
			/>
		{:else if block.kind === 'bars'}
			<BarList
				id="{card.id}-{block.id}"
				title={block.title}
				bars={block.bars}
				empty={block.empty}
			/>
		{:else if block.kind === 'meter'}
			<Meter
				id="{card.id}-{block.id}"
				label={block.label}
				value={block.value}
				total={block.total}
			/>
		{:else if block.kind === 'map'}
			<MiniMap
				id="{card.id}-{block.id}"
				title={block.title}
				shapes={block.shapes}
				counts={block.counts}
				empty={block.empty}
			/>
		{:else if block.kind === 'notices'}
			<NoticeList title={block.title} notices={block.notices} empty={block.empty} />
		{:else}
			<LinkList
				title={block.title}
				links={block.links}
				empty={block.empty}
				layout={block.layout ?? 'list'}
				{now}
			/>
		{/if}
	{/each}
</section>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/forms' as forms;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	// Fills its place in the layout, so the cards of a row end on one line.
	.card {
		@include surfaces.card;
		@include surfaces.cornerMarks;
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		min-width: 0;
		height: 100%;
		padding: 0.75rem 1rem 1rem;

		> header {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.8rem;
			min-height: 2rem;

			> h2 {
				font-size: vars.$fontSizeXs;
				letter-spacing: vars.$trackingWidest;
				text-transform: uppercase;
				color: clr.$accentColor;
			}

			> a {
				@include forms.toolButton;
				margin: -0.4rem -0.5rem -0.4rem 0;
			}
		}
	}

	// A mouse needs no touch sized target here, and the header stays one line high.
	@media (pointer: fine) {
		.card > header > a {
			width: 2rem;
			height: 2rem;
			margin: 0 -0.3rem 0 0;
		}
	}
</style>
