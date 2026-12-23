<script lang="ts">
	import { page } from '$app/state';
	import { MODULES } from '#lib/modules/registry.ts';
	import { deLocalizeHref } from '#lib/paraglide/runtime.js';
	import { pageTitle } from '#lib/utils/title.ts';
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		metaDescription: string;
		sigil?: string;
		description?: string;
		/** Facts about what the page shows, in a line under the title. */
		meta?: Snippet;
		actions?: Snippet;
		/** Uses the whole width the sidebar leaves, for pages laid out as a grid of panels. */
		wide?: boolean;
		/** Fills the content area edge to edge, for pages such as the map; the header is only read out. */
		fill?: boolean;
		children: Snippet;
	}

	let {
		title,
		metaDescription,
		sigil = '',
		description = '',
		meta,
		actions,
		wide = false,
		fill = false,
		children
	}: Props = $props();

	/** The module the address belongs to; its icon stands beside the sigil on all of its pages. */
	const ModuleIcon = $derived.by(() => {
		const path = deLocalizeHref(page.url.pathname);
		return MODULES.find((module) => path === module.href || path.startsWith(`${module.href}/`))
			?.icon;
	});
</script>

<svelte:head>
	<title>{pageTitle(page.data.organizationName, title)}</title>
	<meta name="description" content={metaDescription} />
</svelte:head>

<section class="page" class:fill class:wide>
	<header class="head" class:visually-hidden={fill}>
		<div class="titles">
			{#if sigil}
				<p class="sigil">
					{#if ModuleIcon !== undefined}
						<ModuleIcon size="0.95rem" />
					{/if}
					++ {sigil} ++
				</p>
			{/if}
			<h1>{title}</h1>
			{#if description}
				<p class="description">{description}</p>
			{/if}
			{#if meta}
				<div class="meta">
					{@render meta()}
				</div>
			{/if}
		</div>
		{#if actions}
			<div class="actions">
				{@render actions()}
			</div>
		{/if}
	</header>
	<div class="body">
		{@render children()}
	</div>
</section>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/variables' as vars;

	@keyframes pageIn {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	.page {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: clamp(1.4rem, 3vw, 2rem);
		min-width: 0;
		width: 100%;
		max-width: 76rem;
		margin-inline: auto;
		padding: clamp(1.6rem, 3.5vw, 2.4rem) clamp(1.2rem, 4vw, 2rem) clamp(2.5rem, 6vw, 4rem);

		// The top bar already clears the account button on phones.
		@media (max-width: vars.$mobileMax) {
			padding: 1.5rem calc(1.1rem + env(safe-area-inset-right))
				calc(2.5rem + env(safe-area-inset-bottom)) calc(1.1rem + env(safe-area-inset-left));
		}
	}

	// The account button floats in the top right corner. A page starts beside it instead of below
	// it, so the header keeps clear of the button on the right.
	@media (min-width: vars.$desktopMin) {
		.page:not(.fill) > .head {
			padding-right: 3.8rem;
		}
	}

	.page.wide {
		gap: clamp(1rem, 2vw, 1.4rem);
		max-width: 108rem;

		@media (min-width: vars.$desktopMin) {
			padding-top: clamp(1.2rem, 2.5vw, 1.8rem);
		}
	}

	.page.fill {
		gap: 0;
		max-width: none;
		padding: 0;

		> .body {
			display: flex;
			flex-direction: column;
			min-height: 0;
			animation: none;
		}
	}

	.head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1.5rem;
		flex-wrap: wrap;
		padding-bottom: clamp(1rem, 2.5vw, 1.4rem);
		border-bottom: 1px solid clr.$borderSubtleColor;
		animation: pageIn vars.$durationSlow vars.$easeOut both;

		> .titles {
			min-width: 0;

			> .sigil {
				display: flex;
				align-items: center;
				gap: 0.6rem;
				font-size: vars.$fontSize2xs;
				letter-spacing: vars.$trackingSigil;
				text-transform: uppercase;
				color: clr.$sigilColor;

				> :global(svg) {
					flex: none;
					width: var(--icon-size, 0.95rem);
					height: var(--icon-size, 0.95rem);
				}
			}

			> h1 {
				margin-top: 0.7rem;
				font-size: vars.$fontSizePageTitle;
				line-height: 1.1;
			}

			> .description {
				margin-top: 0.6rem;
				max-width: 60ch;
				font-family: vars.$proseFont;
				font-size: vars.$fontSizeLead;
				line-height: 1.55;
				color: clr.$textSecondaryColor;
			}

			> .meta {
				display: flex;
				flex-wrap: wrap;
				gap: 0.2rem 1.2rem;
				margin-top: 0.6rem;
				font-size: vars.$fontSizeXs;
				letter-spacing: vars.$trackingSlight;
				color: clr.$textMutedColor;
			}
		}

		> .actions {
			display: flex;
			align-items: center;
			gap: 0.7rem;
			flex-wrap: wrap;
		}
	}

	.body {
		flex: 1;
		animation: pageIn vars.$durationSlow vars.$easeOut both;
		animation-delay: 70ms;
	}
</style>
