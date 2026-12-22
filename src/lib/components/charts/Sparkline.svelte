<script lang="ts">
	import type { DashboardDay } from '#lib/types/dashboard.ts';
	import { linePath } from '#lib/utils/chart.ts';

	interface Props {
		days: DashboardDay[];
	}

	let { days }: Props = $props();

	// The box stretches with its place, so the line is drawn in its own units and the stroke keeps
	// its width whatever the stretch.
	const WIDTH = 100;
	const HEIGHT = 28;
	const PAD = 2;

	const highest = $derived(Math.max(1, ...days.map((day) => day.value)));
	const points = $derived(
		days.map((day, index): [number, number] => [
			(index / Math.max(days.length - 1, 1)) * WIDTH,
			HEIGHT - PAD - (day.value / highest) * (HEIGHT - 2 * PAD)
		])
	);
	const line = $derived(linePath(points));
	const area = $derived(`${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`);
</script>

<!-- Decorative: the tile's number and the cards below carry what this shape hints at. -->
<svg viewBox="0 0 {WIDTH} {HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
	{#if points.length > 1}
		<path class="area" d={area} />
		<path class="line" d={line} />
	{/if}
</svg>

<style lang="scss">
	@use '../../../styles/colors' as clr;

	svg {
		display: block;
		width: 100%;
		height: 1.75rem;
	}

	.area {
		fill: clr.$chartColor;
		opacity: 0.12;
	}

	.line {
		fill: none;
		stroke: clr.$chartColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
</style>
