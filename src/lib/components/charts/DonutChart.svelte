<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { DashboardPart } from '#lib/types/dashboard.ts';
	import { shareLabel } from '#lib/utils/chart.ts';
	import { formatBytes } from '#lib/utils/format.ts';

	interface Props {
		id: string;
		title: string;
		/** At most four parts with a color of their own, in a fixed order, and a neutral rest. */
		parts: DashboardPart[];
		unit: 'count' | 'bytes';
		/** Shown in place of the ring while every part is zero. */
		empty: string;
	}

	let { id, title, parts, unit, empty }: Props = $props();

	// The ring is drawn on a circle whose length counts as 100, so a part's share is its dash.
	const RADIUS = 40;
	const STROKE = 14;
	const SIZE = 2 * RADIUS + STROKE;
	/** The gap in the surface's color between two parts, as a share of the ring. */
	const GAP = 0.9;

	/** The part under the pointer or the keyboard focus, or null. */
	let active = $state<string | null>(null);

	const locale = $derived(getLocale());
	const numberFormat = $derived(new Intl.NumberFormat(locale));

	function format(value: number): string {
		if (unit === 'bytes') {
			return formatBytes(value, locale);
		}
		return numberFormat.format(value);
	}

	const total = $derived(parts.reduce((sum, part) => sum + part.value, 0));

	/** A color follows its part, not its rank: a part that is zero today keeps its slot. */
	const entries = $derived.by(() => {
		let slot = 0;
		return parts.map((part) => {
			let tone = 'neutral';
			if (part.neutral !== true) {
				slot += 1;
				tone = `s${slot}`;
			}
			return { ...part, tone };
		});
	});

	const arcs = $derived.by(() => {
		const drawn = entries.filter((entry) => entry.value > 0);
		let gap = GAP;
		if (drawn.length < 2) {
			gap = 0;
		}
		let offset = 0;
		return drawn.map((entry) => {
			const share = (entry.value / total) * 100;
			// A sliver stays visible; the list beside the ring has its true share.
			const length = Math.max(share - gap, 0.6);
			const arc = { id: entry.id, tone: entry.tone, length, offset: -offset };
			offset += share;
			return arc;
		});
	});
</script>

<div class="block">
	<h3 id="{id}Title">{title}</h3>
	{#if total === 0}
		<p class="empty">{empty}</p>
	{:else}
		<div class="split">
			<div class="ring">
				<svg viewBox="0 0 {SIZE} {SIZE}" aria-hidden="true">
					<g transform="rotate(-90 {SIZE / 2} {SIZE / 2})">
						{#each arcs as arc (arc.id)}
							<circle
								class={arc.tone}
								class:dim={active !== null && active !== arc.id}
								cx={SIZE / 2}
								cy={SIZE / 2}
								r={RADIUS}
								pathLength="100"
								stroke-width={STROKE}
								stroke-dasharray="{arc.length} {100 - arc.length}"
								stroke-dashoffset={arc.offset}
								role="presentation"
								onpointerenter={() => (active = arc.id)}
								onpointerleave={() => (active = null)}
							/>
						{/each}
					</g>
				</svg>
				<p class="center">
					<strong>{format(total)}</strong>
					<span>{m.dashboard_chart_total()}</span>
				</p>
			</div>
			<!-- The list is the chart's data in words: every part with its amount and its share. -->
			<ul class="legend" aria-labelledby="{id}Title">
				{#each entries as entry (entry.id)}
					<li
						class:dim={active !== null && active !== entry.id}
						onpointerenter={() => (active = entry.id)}
						onpointerleave={() => (active = null)}
					>
						<span class="swatch {entry.tone}" aria-hidden="true"></span>
						<span class="name">{entry.label}</span>
						<span class="value">{format(entry.value)}</span>
						<span class="share">{shareLabel(entry.value, total, locale)}</span>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	.block {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		min-width: 0;

		> h3 {
			@include surfaces.blockHeading;
		}

		> .empty {
			font-size: vars.$fontSizeSm;
			color: clr.$textMutedColor;
		}
	}

	.split {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.8rem;
	}

	.ring {
		position: relative;
		flex: none;
		width: 7.4rem;
		height: 7.4rem;

		> svg {
			display: block;
			width: 100%;
			height: 100%;

			circle {
				fill: none;
				transition: opacity vars.$durationFast vars.$easeStandard;

				&.dim {
					opacity: 0.35;
				}
			}
		}

		> .center {
			position: absolute;
			inset: 0;
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			line-height: 1.2;
			pointer-events: none;

			> strong {
				font-size: vars.$fontSizeMd;
				color: clr.$textPrimaryColor;
			}

			> span {
				font-size: vars.$fontSize2xs;
				letter-spacing: vars.$trackingWide;
				text-transform: uppercase;
				color: clr.$textMutedColor;
			}
		}
	}

	.legend {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto auto;
		gap: 0.3rem 0.6rem;
		align-items: center;
		width: 100%;
		margin: 0;
		padding: 0;
		list-style: none;

		> li {
			display: grid;
			grid-column: 1 / -1;
			grid-template-columns: subgrid;
			align-items: center;
			font-size: vars.$fontSizeSm;
			color: clr.$textSecondaryColor;
			transition: opacity vars.$durationFast vars.$easeStandard;

			&.dim {
				opacity: 0.45;
			}

			> .swatch {
				width: 0.6rem;
				height: 0.6rem;
				border-radius: 2px;
			}

			> .name {
				min-width: 0;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}

			> .value {
				font-variant-numeric: tabular-nums;
				text-align: right;
				color: clr.$textPrimaryColor;
			}

			> .share {
				font-size: vars.$fontSizeXs;
				font-variant-numeric: tabular-nums;
				text-align: right;
				color: clr.$textMutedColor;
			}
		}
	}

	// With room for both, the list stands beside the ring.
	@container (min-width: 27rem) {
		.split {
			flex-direction: row;
			gap: 1.1rem;
		}
	}

	circle.s1 {
		stroke: clr.$chartColor;
	}

	circle.s2 {
		stroke: clr.$chart2Color;
	}

	circle.s3 {
		stroke: clr.$chart3Color;
	}

	circle.s4 {
		stroke: clr.$chart4Color;
	}

	circle.neutral {
		stroke: clr.$chartNeutralColor;
	}

	.swatch.s1 {
		background-color: clr.$chartColor;
	}

	.swatch.s2 {
		background-color: clr.$chart2Color;
	}

	.swatch.s3 {
		background-color: clr.$chart3Color;
	}

	.swatch.s4 {
		background-color: clr.$chart4Color;
	}

	.swatch.neutral {
		background-color: clr.$chartNeutralColor;
	}
</style>
