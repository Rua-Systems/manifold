<script lang="ts">
	import Sparkline from '#lib/components/charts/Sparkline.svelte';
	import { MODULES } from '#lib/modules/registry.ts';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { DashboardTile } from '#lib/types/dashboard.ts';
	import type { AppPath } from '#lib/types/navigation.ts';
	import { formatBytes } from '#lib/utils/format.ts';
	import { localizedHref } from '#lib/utils/navigation.ts';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';

	interface Props {
		tile: DashboardTile;
	}

	let { tile }: Props = $props();

	const locale = $derived(getLocale());
	const ModuleIcon = $derived(MODULES.find((module) => module.id === tile.module)?.icon);
	const value = $derived.by(() => {
		if (tile.unit === 'bytes') {
			return formatBytes(tile.value, locale);
		}
		return new Intl.NumberFormat(locale).format(tile.value);
	});
</script>

<!-- The whole tile opens the page its number sums up. -->
<a class="tile" href={localizedHref(tile.href as AppPath)}>
	<span class="label">
		{#if ModuleIcon !== undefined}
			<ModuleIcon size="1rem" />
		{:else}
			<ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" />
		{/if}
		{tile.label}
	</span>
	<span class="figure">
		<strong>{value}</strong>
		{#if tile.trend !== undefined}
			<span class="trend" title={tile.trend.label}>
				<Sparkline days={tile.trend.days} />
			</span>
		{/if}
	</span>
	<!-- Rendered always, so tiles with and without a second line stay one height. -->
	<span class="detail">{tile.detail ?? ''}</span>
</a>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	.tile {
		@include surfaces.card;
		@include surfaces.cornerMarks;
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		min-width: 0;
		height: 100%;
		padding: 0.75rem 1rem 0.85rem;
		color: inherit;
		text-decoration: none;
		transition:
			border-color vars.$durationFast vars.$easeStandard,
			background-color vars.$durationFast vars.$easeStandard;

		&:hover {
			background-color: clr.$surfaceHoverColor;
			border-color: clr.$accentMutedColor;
		}

		> .label {
			display: flex;
			align-items: center;
			gap: 0.45rem;
			font-size: vars.$fontSizeXs;
			letter-spacing: vars.$trackingWider;
			text-transform: uppercase;
			color: clr.$textSecondaryColor;

			> :global(svg) {
				flex: none;
				width: var(--icon-size, 1rem);
				height: var(--icon-size, 1rem);
				color: clr.$accentColor;
			}
		}

		// The number and the shape of its last days share a line, so the shape keeps its width
		// whatever the line below says.
		> .figure {
			display: flex;
			align-items: flex-end;
			gap: 0.9rem;

			> strong {
				flex: none;
				font-size: 1.7rem;
				line-height: 1.05;
				letter-spacing: vars.$trackingTight;
				color: clr.$textPrimaryColor;
			}

			> .trend {
				flex: 1;
				min-width: 0;
				max-width: 9rem;
				margin-left: auto;
				padding-bottom: 0.15rem;
			}
		}

		> .detail {
			min-height: 1.1rem;
			font-size: vars.$fontSizeXs;
			color: clr.$textSecondaryColor;
		}
	}
</style>
