<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { DashboardDay } from '#lib/types/dashboard.ts';

	interface Props {
		id: string;
		title: string;
		/** Consecutive days, oldest first, ending today. */
		days: DashboardDay[];
	}

	let { id, title, days }: Props = $props();

	const LEVELS = 4;

	/** The day under the pointer or the keyboard, or null. */
	let active = $state<number | null>(null);

	const locale = $derived(getLocale());
	const numberFormat = $derived(new Intl.NumberFormat(locale));
	const dayFormat = $derived(
		new Intl.DateTimeFormat(locale, {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			timeZone: 'UTC'
		})
	);
	const monthFormat = $derived(
		new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
	);

	function dateOf(day: string): Date {
		return new Date(`${day}T00:00:00Z`);
	}

	/** Monday is row one, as the weeks run in most of the world. */
	function weekday(day: string): number {
		return (dateOf(day).getUTCDay() + 6) % 7;
	}

	const highest = $derived(Math.max(0, ...days.map((day) => day.value)));
	const total = $derived(days.reduce((sum, day) => sum + day.value, 0));

	/** 0 for a day without any, else 1 to 4 by its share of the busiest day. */
	function level(value: number): number {
		if (value <= 0 || highest <= 0) {
			return 0;
		}
		return Math.max(1, Math.ceil((value / highest) * LEVELS));
	}

	/** Empty cells before the first day, so every column is a week from Monday to Sunday. */
	const lead = $derived.by(() => {
		if (days.length === 0) {
			return 0;
		}
		return weekday(days[0].day);
	});
	const columns = $derived(Math.ceil((lead + days.length) / 7));

	/** The month's name above the first column that starts in it. */
	const months = $derived.by(() => {
		const marks: { column: number; label: string }[] = [];
		let previous = -1;
		days.forEach((day, index) => {
			const month = dateOf(day.day).getUTCMonth();
			const column = Math.floor((lead + index) / 7);
			if (month !== previous && weekday(day.day) === 0) {
				marks.push({ column, label: monthFormat.format(dateOf(day.day)) });
				previous = month;
			}
		});
		return marks;
	});

	function describe(index: number): string {
		const day = days[index];
		return m.dashboard_chart_value({
			value: numberFormat.format(day.value),
			date: dayFormat.format(dateOf(day.day))
		});
	}

	const summary = $derived.by(() => {
		const peak = days.reduce<DashboardDay | null>((best, day) => {
			if (best === null || day.value > best.value) {
				return day;
			}
			return best;
		}, null);
		if (total === 0 || peak === null) {
			return m.dashboard_chart_none();
		}
		return m.dashboard_chart_summary({
			total: numberFormat.format(total),
			date: dayFormat.format(dateOf(peak.day)),
			max: numberFormat.format(peak.value)
		});
	});

	function onPointerMove(event: PointerEvent): void {
		const index = Number((event.target as HTMLElement).dataset.index);
		if (Number.isInteger(index) && index >= 0) {
			active = index;
		} else {
			active = null;
		}
	}

	function onKeydown(event: KeyboardEvent): void {
		const last = days.length - 1;
		let next = active ?? last;
		if (event.key === 'ArrowLeft') {
			next -= 7;
		} else if (event.key === 'ArrowRight') {
			next += 7;
		} else if (event.key === 'ArrowUp') {
			next -= 1;
		} else if (event.key === 'ArrowDown') {
			next += 1;
		} else if (event.key === 'Home') {
			next = 0;
		} else if (event.key === 'End') {
			next = last;
		} else {
			return;
		}
		event.preventDefault();
		active = Math.min(Math.max(next, 0), last);
	}

	const spoken = $derived.by(() => {
		if (active === null || days[active] === undefined) {
			return summary;
		}
		return describe(active);
	});
</script>

<div class="block">
	<h3 id="{id}Title">{title}</h3>
	<p class="summary">{summary}</p>
	<div class="frame" style:--columns={columns}>
		<div class="months" aria-hidden="true">
			{#each months as mark (mark.column)}
				<span style:grid-column={mark.column + 1}>{mark.label}</span>
			{/each}
		</div>
		<!-- A slider over the days: arrow keys move by day and by week; the table has them all. -->
		<div
			class="grid"
			role="slider"
			aria-labelledby="{id}Title"
			aria-valuemin={0}
			aria-valuemax={Math.max(days.length - 1, 0)}
			aria-valuenow={active ?? Math.max(days.length - 1, 0)}
			aria-valuetext={spoken}
			tabindex="0"
			onkeydown={onKeydown}
			onfocus={() => (active ??= days.length - 1)}
			onblur={() => (active = null)}
			onpointermove={onPointerMove}
			onpointerleave={() => (active = null)}
		>
			{#each { length: lead }, index (index)}
				<span class="blank"></span>
			{/each}
			{#each days as day, index (day.day)}
				<span
					class="cell l{level(day.value)}"
					class:active={active === index}
					data-index={index}
				></span>
			{/each}
		</div>
	</div>
	<div class="foot">
		<p class="tip" aria-hidden="true">
			{#if active !== null && days[active] !== undefined}
				{describe(active)}
			{/if}
		</p>
		<p class="scale" aria-hidden="true">
			<span>{m.dashboard_chart_less()}</span>
			{#each { length: LEVELS + 1 }, step (step)}
				<span class="cell l{step}"></span>
			{/each}
			<span>{m.dashboard_chart_more()}</span>
		</p>
	</div>
	<!-- A table keeps its own height whatever the class says, so a box around it is hidden. -->
	<div class="visually-hidden">
		<table>
			<caption>{title}</caption>
			<thead>
				<tr>
					<th scope="col">{m.dashboard_chart_day()}</th>
					<th scope="col">{m.dashboard_chart_count()}</th>
				</tr>
			</thead>
			<tbody>
				{#each days as day (day.day)}
					<tr>
						<th scope="row">{dayFormat.format(dateOf(day.day))}</th>
						<td>{numberFormat.format(day.value)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	$gap: 3px;
	$tipLine: 1.2rem;

	.block {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		min-width: 0;

		> h3 {
			@include surfaces.blockHeading;
		}

		> .summary {
			font-size: vars.$fontSizeSm;
			color: clr.$textSecondaryColor;
		}
	}

	// The cells are squares that share the card's width, up to a size that still reads as a grid.
	.frame {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		width: 100%;
		max-width: calc(var(--columns) * 1.6rem);
	}

	.months {
		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		gap: $gap;
		min-height: 0.9rem;
		font-size: vars.$fontSize2xs;
		color: clr.$textMutedColor;

		> span {
			white-space: nowrap;
		}
	}

	.grid {
		display: grid;
		grid-template-rows: repeat(7, auto);
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		grid-auto-flow: column;
		gap: $gap;
		border-radius: vars.$radius;

		&:focus-visible {
			outline: 2px solid clr.$focusRingColor;
			outline-offset: 3px;
		}

		> .blank,
		> .cell {
			aspect-ratio: 1;
		}
	}

	.cell {
		border-radius: 2px;

		&.active {
			outline: 1px solid clr.$textPrimaryColor;
			outline-offset: 1px;
		}

		&.l0 {
			background-color: clr.$chartStep0Color;
		}

		&.l1 {
			background-color: clr.$chartStep1Color;
		}

		&.l2 {
			background-color: clr.$chartStep2Color;
		}

		&.l3 {
			background-color: clr.$chartStep3Color;
		}

		&.l4 {
			background-color: clr.$chartStep4Color;
		}
	}

	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;

		// One line of a fixed height that is there with or without a day in it, and that cuts a
		// long date short instead of wrapping: showing a day's value moves nothing.
		> .tip {
			flex: 1 1 0;
			min-width: 0;
			height: $tipLine;
			overflow: hidden;
			font-size: vars.$fontSizeSm;
			line-height: $tipLine;
			white-space: nowrap;
			text-overflow: ellipsis;
			color: clr.$textPrimaryColor;
		}

		> .scale {
			display: flex;
			flex: none;
			align-items: center;
			gap: $gap;
			font-size: vars.$fontSize2xs;
			color: clr.$textMutedColor;

			> .cell {
				width: 0.65rem;
				height: 0.65rem;
			}

			> span:first-child {
				margin-right: 0.3rem;
			}

			> span:last-child {
				margin-left: 0.3rem;
			}
		}
	}
</style>
