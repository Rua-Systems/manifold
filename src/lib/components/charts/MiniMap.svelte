<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { DashboardPart, DashboardShape } from '#lib/types/dashboard.ts';

	interface Props {
		id: string;
		title: string;
		shapes: DashboardShape[];
		/** How many features there are of each kind, also those not drawn. */
		counts: DashboardPart[];
		empty: string;
	}

	let { id, title, shapes, counts, empty }: Props = $props();

	// Drawn without tiles, so nothing is fetched from a map host: the shapes alone, placed by
	// their coordinates over a plain grid.
	const WIDTH = 320;
	const HEIGHT = 170;
	const PAD = 18;
	const GRID = 40;
	/** The least span in degrees, so one pin does not fill the whole plot. */
	const MIN_SPAN = 0.5;

	const numberFormat = $derived(new Intl.NumberFormat(getLocale()));
	const total = $derived(counts.reduce((sum, count) => sum + count.value, 0));

	/**
	 * Longitude and latitude laid flat, longitudes narrowed by the cosine of the middle latitude so
	 * shapes keep their proportions, then fitted into the plot.
	 */
	const project = $derived.by(() => {
		const positions = shapes.flatMap((shape) => shape.positions);
		const longitudes = positions.map(([longitude]) => longitude);
		const latitudes = positions.map(([, latitude]) => latitude);
		const south = Math.min(...latitudes);
		const north = Math.max(...latitudes);
		const middle = (south + north) / 2;
		const narrow = Math.max(Math.cos((middle * Math.PI) / 180), 0.2);
		const west = Math.min(...longitudes) * narrow;
		const east = Math.max(...longitudes) * narrow;
		const spanX = Math.max(east - west, MIN_SPAN);
		const spanY = Math.max(north - south, MIN_SPAN);
		const scale = Math.min((WIDTH - 2 * PAD) / spanX, (HEIGHT - 2 * PAD) / spanY);
		const centerX = (west + east) / 2;
		return ([longitude, latitude]: [number, number]): [number, number] => [
			WIDTH / 2 + (longitude * narrow - centerX) * scale,
			HEIGHT / 2 - (latitude - middle) * scale
		];
	});

	function path(shape: DashboardShape): string {
		const points = shape.positions.map((position) => {
			const [x, y] = project(position);
			return `${x.toFixed(1)},${y.toFixed(1)}`;
		});
		let closing = '';
		if (shape.kind === 'polygon') {
			closing = ' Z';
		}
		return `M${points.join(' L')}${closing}`;
	}

	const polygons = $derived(shapes.filter((shape) => shape.kind === 'polygon'));
	const lines = $derived(shapes.filter((shape) => shape.kind === 'line'));
	const points = $derived(
		shapes.filter((shape) => shape.kind === 'point').map((shape) => project(shape.positions[0]))
	);
	const spoken = $derived(
		counts.map((count) => `${count.label}: ${numberFormat.format(count.value)}`).join(', ')
	);
	const gridX = Array.from(
		{ length: Math.floor(WIDTH / GRID) },
		(_, index) => (index + 1) * GRID
	);
	const gridY = Array.from(
		{ length: Math.floor(HEIGHT / GRID) },
		(_, index) => (index + 1) * GRID
	);
</script>

<div class="block">
	<h3 id="{id}Title">{title}</h3>
	{#if total === 0}
		<p class="empty">{empty}</p>
	{:else}
		<svg viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-labelledby="{id}Title {id}Counts">
			<desc id="{id}Counts">{spoken}</desc>
			{#each gridX as x (x)}
				<line class="grid" x1={x} x2={x} y1="0" y2={HEIGHT} />
			{/each}
			{#each gridY as y (y)}
				<line class="grid" x1="0" x2={WIDTH} y1={y} y2={y} />
			{/each}
			{#each polygons as shape, index (index)}
				<path class="polygon" d={path(shape)} />
			{/each}
			{#each lines as shape, index (index)}
				<path class="line" d={path(shape)} />
			{/each}
			{#each points as [x, y], index (index)}
				<circle class="point" cx={x} cy={y} r="4.5" />
			{/each}
		</svg>
		<!-- Each kind has its own mark beside its color, so the color is not what tells them apart. -->
		<ul class="legend">
			{#each counts as count (count.id)}
				<li>
					<svg class="key" viewBox="0 0 16 12" aria-hidden="true">
						{#if count.id === 'point'}
							<circle class="point" cx="8" cy="6" r="4" />
						{:else if count.id === 'line'}
							<path class="line" d="M1,10 L6,4 L10,8 L15,2" />
						{:else}
							<path class="polygon" d="M2,2 H14 V10 H2 Z" />
						{/if}
					</svg>
					<span>{count.label}</span>
					<strong>{numberFormat.format(count.value)}</strong>
				</li>
			{/each}
		</ul>
		{#if shapes.length < total}
			<p class="more">
				{m.dashboard_map_more({
					shown: numberFormat.format(shapes.length),
					total: numberFormat.format(total)
				})}
			</p>
		{/if}
	{/if}
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	.block {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 0;

		> h3 {
			@include surfaces.blockHeading;
		}

		> .empty,
		> .more {
			font-size: vars.$fontSizeSm;
			color: clr.$textMutedColor;
		}

		> svg {
			display: block;
			width: 100%;
			height: auto;
			background-color: clr.$backgroundColor;
			border: 1px solid clr.$borderMutedColor;
			border-radius: vars.$radius;
		}
	}

	.grid {
		stroke: clr.$borderMutedColor;
		stroke-width: 1;
		shape-rendering: crispEdges;
	}

	.polygon {
		fill: clr.$chart3Color;
		fill-opacity: 0.18;
		stroke: clr.$chart3Color;
		stroke-width: 1.5;
		stroke-linejoin: round;
	}

	.line {
		fill: none;
		stroke: clr.$chart2Color;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.point {
		fill: clr.$chartColor;
		stroke: clr.$backgroundColor;
		stroke-width: 2;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 1rem;
		margin: 0;
		padding: 0;
		list-style: none;

		> li {
			display: flex;
			align-items: center;
			gap: 0.4rem;
			font-size: vars.$fontSizeSm;
			color: clr.$textSecondaryColor;

			> .key {
				flex: none;
				width: 1rem;
				height: 0.75rem;

				> .point {
					stroke: none;
				}
			}

			> strong {
				font-variant-numeric: tabular-nums;
				color: clr.$textPrimaryColor;
			}
		}
	}
</style>
