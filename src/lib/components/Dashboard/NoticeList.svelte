<script lang="ts">
	import type { DashboardNotice } from '#lib/types/dashboard.ts';
	import type { AppPath } from '#lib/types/navigation.ts';
	import { localizedHref } from '#lib/utils/navigation.ts';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Info from '@lucide/svelte/icons/info';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	interface Props {
		title: string;
		notices: DashboardNotice[];
		/** Said when nothing needs attention, which is good news. */
		empty: string;
	}

	let { title, notices, empty }: Props = $props();

	const ICONS = { info: Info, warning: TriangleAlert, error: CircleX };
</script>

<div class="block">
	<h3>{title}</h3>
	{#if notices.length === 0}
		<p class="clear">
			<CircleCheck size={16} strokeWidth={1.5} aria-hidden="true" />
			{empty}
		</p>
	{:else}
		<ul>
			{#each notices as notice (notice.id)}
				{@const Icon = ICONS[notice.level]}
				<li>
					<a class={notice.level} href={localizedHref(notice.href as AppPath)}>
						<Icon size={16} strokeWidth={1.5} aria-hidden="true" />
						<span>{notice.text}</span>
					</a>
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
		gap: 0.45rem;
		min-width: 0;

		> h3 {
			@include surfaces.blockHeading;
		}

		> .clear {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			font-size: vars.$fontSizeSm;
			color: clr.$successColor;
		}

		> ul {
			display: flex;
			flex-direction: column;
			gap: 0.4rem;
			margin: 0;
			padding: 0;
			list-style: none;

			> li > a {
				display: flex;
				align-items: flex-start;
				gap: 0.55rem;
				padding: 0.5rem 0.6rem;
				font-size: vars.$fontSizeSm;
				line-height: 1.45;
				color: clr.$textPrimaryColor;
				text-decoration: none;
				border: 1px solid transparent;
				border-radius: vars.$radius;

				// The icon sits on the first line of a notice that wraps.
				> :global(svg) {
					flex: none;
					margin-top: 0.1rem;
				}

				&.info {
					background-color: clr.$infoWashColor;
					border-color: clr.$infoBorderColor;

					> :global(svg) {
						color: clr.$infoColor;
					}
				}

				&.warning {
					background-color: clr.$warningWashColor;
					border-color: clr.$warningBorderColor;

					> :global(svg) {
						color: clr.$warningColor;
					}
				}

				&.error {
					background-color: clr.$errorWashColor;
					border-color: clr.$errorBorderColor;

					> :global(svg) {
						color: clr.$errorColor;
					}
				}

				&:hover {
					text-decoration: underline;
				}
			}
		}
	}
</style>
