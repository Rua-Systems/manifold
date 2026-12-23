<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { DashboardSeries } from '#lib/types/dashboard.ts';
	import { dayTime, fraction, linePath, niceCeiling } from '#lib/utils/chart.ts';
	import { formatBytes } from '#lib/utils/format.ts';

	interface Props {
		id: string;
		title: string;
		/** Up to four lines over the same days; each keeps its color and its stroke pattern. */
		series: DashboardSeries[];
		unit: 'count' | 'bytes';
		/** Shown in place of the chart while there are fewer than two days to draw. */
		empty: string;
		/** The height of the chart in CSS pixels; the width follows the card. */
		height?: number;
	}

	let { id, title, series, unit, empty, height: wanted }: Props = $props();

	/** A size over time is a side note under other blocks; counts are the card's subject. */
	const height = $derived.by(() => {
		if (wanted !== undefined) {
			return wanted;
		}
		if (unit === 'bytes') {
			return 120;
		}
		return 200;
	});

	const TOP = 12;
	const BOTTOM = 22;
	const RIGHT = 8;

	let width = $state(560);
	/** The day under the pointer or the keyboard, or null. */
	let active = $state<number | null>(null);

	const locale = $derived(getLocale());
	const numberFormat = $derived(new Intl.NumberFormat(locale));
	const dayFormat = $derived(
		new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
	);

	const days = $derived(series[0]?.days.map((day) => day.day) ?? []);
	const drawable = $derived(days.length > 1);
	/** Sizes need room for their unit beside the axis. */
	const left = $derived.by(() => {
		if (unit === 'bytes') {
			return 58;
		}
		return 30;
	});
	const plotHeight = $derived(height - TOP - BOTTOM);

	function format(value: number): string {
		if (unit === 'bytes') {
			return formatBytes(value, locale);
		}
		return numberFormat.format(value);
	}

	function label(day: string): string {
		return dayFormat.format(new Date(`${day}T00:00:00Z`));
	}

	const values = $derived(series.flatMap((line) => line.days.map((day) => day.value)));
	/**
	 * Counts are read against zero. A size that grows slowly would be a flat line against zero, so
	 * its axis spans what was measured, with a little air above and below.
	 */
	const domain = $derived.by((): [number, number] => {
		const highest = Math.max(0, ...values);
		if (unit === 'count') {
			return [0, niceCeiling(highest)];
		}
		const lowest = Math.min(highest, ...values);
		const air = Math.max((highest - lowest) * 0.15, highest * 0.01, 1);
		return [Math.max(lowest - air, 0), highest + air];
	});
	const gridTicks = $derived.by(() => {
		const [from, to] = domain;
		if (unit === 'count' && to % 2 === 0) {
			return [from, to / 2, to];
		}
		return [from, to];
	});

	const firstTime = $derived(dayTime(days[0] ?? '1970-01-01'));
	const lastTime = $derived(dayTime(days.at(-1) ?? '1970-01-01'));

	function x(index: number): number {
		const span = Math.max(width - left - RIGHT, 1);
		return left + fraction(dayTime(days[index]), firstTime, lastTime) * span;
	}

	function y(value: number): number {
		return TOP + plotHeight - fraction(value, domain[0], domain[1]) * plotHeight;
	}

	const lines = $derived(
		series.map((line, slot) => {
			const points = line.days.map((day, index): [number, number] => [
				x(index),
				y(day.value)
			]);
			const path = linePath(points);
			const last = points.at(-1) ?? [left, TOP + plotHeight];
			let total = line.days.at(-1)?.value ?? 0;
			if (unit === 'count') {
				total = line.days.reduce((sum, day) => sum + day.value, 0);
			}
			return {
				id: line.id,
				label: line.label,
				slot: slot + 1,
				path,
				area: `${path} L${last[0].toFixed(1)},${TOP + plotHeight} L${left},${TOP + plotHeight} Z`,
				points,
				total
			};
		})
	);

	/** First, middle and last day under the axis; the table has every day. */
	const ticks = $derived(
		[...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])].filter(
			(index) => index >= 0
		)
	);

	function anchor(index: number): 'start' | 'middle' | 'end' {
		if (index === 0) {
			return 'start';
		}
		if (index === days.length - 1) {
			return 'end';
		}
		return 'middle';
	}

	function onPointerMove(event: PointerEvent): void {
		const bounds = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
		const pointer = event.clientX - bounds.left;
		let nearest = 0;
		for (let index = 1; index < days.length; index += 1) {
			if (Math.abs(x(index) - pointer) < Math.abs(x(nearest) - pointer)) {
				nearest = index;
			}
		}
		active = nearest;
	}

	function onKeydown(event: KeyboardEvent): void {
		const last = days.length - 1;
		let next = active ?? last;
		if (event.key === 'ArrowLeft') {
			next = Math.max(0, next - 1);
		} else if (event.key === 'ArrowRight') {
			next = Math.min(last, next + 1);
		} else if (event.key === 'Home') {
			next = 0;
		} else if (event.key === 'End') {
			next = last;
		} else {
			return;
		}
		event.preventDefault();
		active = next;
	}

	const tip = $derived.by(() => {
		if (active === null || days[active] === undefined) {
			return null;
		}
		const index = active;
		return {
			date: label(days[index]),
			rows: series.map((line, slot) => ({
				id: line.id,
				slot: slot + 1,
				label: line.label,
				value: format(line.days[index]?.value ?? 0)
			})),
			left: Math.min(Math.max(x(index), 80), Math.max(width - 80, 80))
		};
	});
	const spoken = $derived.by(() => {
		if (tip === null) {
			return title;
		}
		return tip.rows
			.map((row) =>
				m.dashboard_chart_series_value({
					date: tip.date,
					label: row.label,
					value: row.value
				})
			)
			.join('; ');
	});
</script>

<div class="block">
	<h3 id="{id}Title">{title}</h3>
	{#if !drawable}
		<p class="empty">{empty}</p>
	{:else}
		<ul class="legend">
			{#each lines as line (line.id)}
				<li>
					<svg class="key s{line.slot}" viewBox="0 0 18 6" aria-hidden="true">
						<line x1="1" x2="17" y1="3" y2="3" />
					</svg>
					<span class="name">{line.label}</span>
					<span class="total">{format(line.total)}</span>
				</li>
			{/each}
		</ul>
		<!-- A slider over the days: arrow keys pick a day and read its values; the table has all. -->
		<div
			class="chart"
			bind:clientWidth={width}
			role="slider"
			aria-labelledby="{id}Title"
			aria-valuemin={0}
			aria-valuemax={days.length - 1}
			aria-valuenow={active ?? days.length - 1}
			aria-valuetext={spoken}
			tabindex="0"
			onkeydown={onKeydown}
			onfocus={() => (active ??= days.length - 1)}
			onblur={() => (active = null)}
		>
			<svg
				{width}
				{height}
				viewBox="0 0 {width} {height}"
				aria-hidden="true"
				onpointermove={onPointerMove}
				onpointerleave={() => (active = null)}
			>
				{#each gridTicks as tick (tick)}
					<line class="grid" x1={left} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
					<text
						class="axis"
						x={left - 6}
						y={y(tick)}
						text-anchor="end"
						dominant-baseline="middle"
					>
						{format(tick)}
					</text>
				{/each}
				{#if lines[0] !== undefined}
					<path class="area s1" d={lines[0].area} />
				{/if}
				{#if active !== null}
					<line
						class="cross"
						x1={x(active)}
						x2={x(active)}
						y1={TOP}
						y2={TOP + plotHeight}
					/>
				{/if}
				{#each lines as line (line.id)}
					<path class="line s{line.slot}" d={line.path} />
				{/each}
				{#each lines as line (line.id)}
					{@const point = line.points[active ?? line.points.length - 1]}
					{#if point !== undefined}
						<circle class="dot s{line.slot}" cx={point[0]} cy={point[1]} r="4" />
					{/if}
				{/each}
				{#each ticks as index (index)}
					<text class="axis" x={x(index)} y={height - 6} text-anchor={anchor(index)}>
						{label(days[index])}
					</text>
				{/each}
			</svg>
			{#if tip !== null}
				<div class="tip" style:left="{tip.left}px" aria-hidden="true">
					<p class="date">{tip.date}</p>
					{#each tip.rows as row (row.id)}
						<p class="row">
							<span class="swatch s{row.slot}"></span>
							<span>{row.label}</span>
							<strong>{row.value}</strong>
						</p>
					{/each}
				</div>
			{/if}
		</div>
		<!-- A table keeps its own height whatever the class says, so a box around it is hidden. -->
		<div class="visually-hidden">
			<table>
				<caption>{title}</caption>
				<thead>
					<tr>
						<th scope="col">{m.dashboard_chart_day()}</th>
						{#each series as line (line.id)}
							<th scope="col">{line.label}</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each days as day, index (day)}
						<tr>
							<th scope="row">{label(day)}</th>
							{#each series as line (line.id)}
								<td>{format(line.days[index]?.value ?? 0)}</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	.block {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		min-width: 0;

		> h3 {
			@include surfaces.blockHeading;
		}

		> .empty {
			font-size: vars.$fontSizeSm;
			color: clr.$textMutedColor;
		}
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 1.1rem;
		margin: 0;
		padding: 0;
		list-style: none;

		> li {
			display: flex;
			align-items: center;
			gap: 0.45rem;
			font-size: vars.$fontSizeSm;
			color: clr.$textSecondaryColor;

			> .key {
				flex: none;
				width: 1.1rem;
				height: 0.4rem;
				fill: none;
				stroke-width: 2;
				stroke-linecap: round;
			}

			> .total {
				font-weight: 700;
				font-variant-numeric: tabular-nums;
				color: clr.$textPrimaryColor;
			}
		}
	}

	.chart {
		position: relative;
		width: 100%;
		border-radius: vars.$radius;

		&:focus-visible {
			outline: 2px solid clr.$focusRingColor;
			outline-offset: 2px;
		}

		// Before the script has measured the place, the chart is drawn at a default width; it must
		// not spill out of a narrow card meanwhile.
		> svg {
			display: block;
			max-width: 100%;
			overflow: visible;
		}

		> .tip {
			@include surfaces.chartTip;
			top: 0;
			transform: translate(-50%, -30%);

			> .date {
				font-size: vars.$fontSizeXs;
				color: clr.$textMutedColor;
			}

			> .row {
				display: flex;
				align-items: center;
				gap: 0.45rem;
				color: clr.$textSecondaryColor;

				> .swatch {
					width: 0.5rem;
					height: 0.5rem;
					border-radius: 2px;
				}

				> strong {
					margin-left: auto;
					padding-left: 0.6rem;
					font-variant-numeric: tabular-nums;
					color: clr.$textPrimaryColor;
				}
			}
		}
	}

	.grid {
		stroke: clr.$borderMutedColor;
		stroke-width: 1;
		shape-rendering: crispEdges;
	}

	.cross {
		stroke: clr.$borderControlColor;
		stroke-width: 1;
		shape-rendering: crispEdges;
	}

	.axis {
		font-size: vars.$fontSize2xs;
		font-variant-numeric: tabular-nums;
		fill: clr.$textMutedColor;
	}

	.area {
		fill: clr.$chartColor;
		opacity: 0.1;
	}

	.line {
		fill: none;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	// The ring in the surface's color keeps a dot readable where it sits on a line.
	.dot {
		stroke: clr.$surfaceColor;
		stroke-width: 2;
	}

	// Each series keeps its color and, for readers who cannot tell the colors apart, its stroke.
	.s1 {
		stroke: clr.$chartColor;
	}

	.s2 {
		stroke: clr.$chart2Color;
		stroke-dasharray: 1 5;
	}

	.s3 {
		stroke: clr.$chart3Color;
		stroke-dasharray: 8 4;
	}

	.s4 {
		stroke: clr.$chart4Color;
		stroke-dasharray: 8 4 1 4;
	}

	.dot.s1,
	.swatch.s1 {
		fill: clr.$chartColor;
		background-color: clr.$chartColor;
	}

	.dot.s2,
	.swatch.s2 {
		fill: clr.$chart2Color;
		background-color: clr.$chart2Color;
	}

	.dot.s3,
	.swatch.s3 {
		fill: clr.$chart3Color;
		background-color: clr.$chart3Color;
	}

	.dot.s4,
	.swatch.s4 {
		fill: clr.$chart4Color;
		background-color: clr.$chart4Color;
	}

	.dot {
		stroke-dasharray: none;
	}

	.dot.s1,
	.dot.s2,
	.dot.s3,
	.dot.s4 {
		stroke: clr.$surfaceColor;
	}
</style>
