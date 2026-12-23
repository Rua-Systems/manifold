<script lang="ts">
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { DashboardPart } from '#lib/types/dashboard.ts';

	interface Props {
		id: string;
		title: string;
		/** Ranked by the caller, the largest first. One hue: the length carries the amount. */
		bars: DashboardPart[];
		empty: string;
	}

	let { id, title, bars, empty }: Props = $props();

	const numberFormat = $derived(new Intl.NumberFormat(getLocale()));
	const highest = $derived(Math.max(1, ...bars.map((bar) => bar.value)));
</script>

<div class="block">
	<h3 id="{id}Title">{title}</h3>
	{#if bars.length === 0}
		<p class="empty">{empty}</p>
	{:else}
		<ul aria-labelledby="{id}Title">
			{#each bars as bar (bar.id)}
				<li>
					<span class="name">{bar.label}</span>
					<span class="value">{numberFormat.format(bar.value)}</span>
					<span class="track" aria-hidden="true">
						<span style:width="{(bar.value / highest) * 100}%"></span>
					</span>
				</li>
			{/each}
		</ul>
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

		> .empty {
			font-size: vars.$fontSizeSm;
			color: clr.$textMutedColor;
		}

		> ul {
			display: flex;
			flex-direction: column;
			gap: 0.55rem;
			margin: 0;
			padding: 0;
			list-style: none;

			> li {
				display: grid;
				grid-template-columns: minmax(0, 1fr) auto;
				gap: 0.25rem 0.8rem;
				font-size: vars.$fontSizeSm;

				> .name {
					overflow: hidden;
					text-overflow: ellipsis;
					white-space: nowrap;
					color: clr.$textSecondaryColor;
				}

				> .value {
					font-variant-numeric: tabular-nums;
					color: clr.$textPrimaryColor;
				}

				> .track {
					grid-column: 1 / -1;
					height: 0.4rem;
					background-color: clr.$chartStep0Color;
					border-radius: 0.2rem;

					> span {
						display: block;
						height: 100%;
						min-width: 2px;
						background-color: clr.$chartColor;
						border-radius: 0.2rem;
					}
				}
			}
		}
	}
</style>
