<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatBytes } from '#lib/utils/format.ts';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	interface Props {
		id: string;
		label: string;
		/** Bytes in use and bytes in all. */
		value: number;
		total: number;
	}

	let { id, label, value, total }: Props = $props();

	/** From here on the bar warns, and from the second mark it calls for action. */
	const FILLING = 0.8;
	const FULL = 0.92;

	const locale = $derived(getLocale());
	const share = $derived.by(() => {
		if (total <= 0) {
			return 0;
		}
		return Math.min(Math.max(value / total, 0), 1);
	});
	const state = $derived.by(() => {
		if (share >= FULL) {
			return 'full';
		}
		if (share >= FILLING) {
			return 'filling';
		}
		return 'fine';
	});
	const detail = $derived(
		m.dashboard_disk_detail({
			free: formatBytes(Math.max(total - value, 0), locale),
			total: formatBytes(total, locale)
		})
	);
	const percent = $derived(
		new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share)
	);
</script>

<div class="block">
	<div class="line">
		<span class="label" id="{id}Label">{label}</span>
		<span class="detail">{detail}</span>
		<strong>{percent}</strong>
	</div>
	<div
		class="track {state}"
		role="meter"
		aria-labelledby="{id}Label"
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={Math.round(share * 100)}
		aria-valuetext="{percent}, {detail}"
	>
		<span style:width="{share * 100}%"></span>
	</div>
	<!-- Rendered always, so a warning that appears does not move what is below. -->
	<p class="note {state}">
		{#if state !== 'fine'}
			<TriangleAlert size={14} strokeWidth={1.5} aria-hidden="true" />
			{#if state === 'full'}
				{m.dashboard_disk_full()}
			{:else}
				{m.dashboard_disk_filling()}
			{/if}
		{/if}
	</p>
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	.block {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		min-width: 0;
	}

	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.6rem;

		> .label {
			@include surfaces.blockHeading;
		}

		> .detail {
			font-size: vars.$fontSizeSm;
			color: clr.$textSecondaryColor;
		}

		> strong {
			margin-left: auto;
			font-size: vars.$fontSizeSm;
			font-variant-numeric: tabular-nums;
			color: clr.$textPrimaryColor;
		}
	}

	.track {
		height: 0.5rem;
		overflow: hidden;
		background-color: clr.$chartStep0Color;
		border-radius: 0.25rem;

		> span {
			display: block;
			height: 100%;
			min-width: 2px;
			background-color: clr.$chartColor;
			border-radius: 0.25rem;
		}

		&.filling > span {
			background-color: clr.$warningColor;
		}

		&.full > span {
			background-color: clr.$errorColor;
		}
	}

	.note {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 1.1rem;
		font-size: vars.$fontSizeXs;

		&.filling {
			color: clr.$warningColor;
		}

		&.full {
			color: clr.$errorColor;
		}
	}
</style>
