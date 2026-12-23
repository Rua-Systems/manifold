<script lang="ts">
	import { MODULES } from '#lib/modules/registry.ts';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { DashboardLink } from '#lib/types/dashboard.ts';
	import { localizedHref } from '#lib/utils/navigation.ts';
	import { relativeTime } from '#lib/utils/time.ts';
	import type { AppPath } from '#lib/types/navigation.ts';

	interface Props {
		title: string;
		links: DashboardLink[];
		empty: string;
		/** Tiles fill rows, for shortcuts; a list reads top to bottom. */
		layout?: 'list' | 'tiles';
		/** The moment the dashboard was measured, so the server and the browser say the same. */
		now: Date;
	}

	let { title, links, empty, layout = 'list', now }: Props = $props();

	const locale = $derived(getLocale());
</script>

{#snippet content(link: DashboardLink)}
	{@const ModuleIcon = MODULES.find((module) => module.id === link.module)?.icon}
	{#if ModuleIcon !== undefined}
		<span class="icon module"><ModuleIcon size="1rem" /></span>
	{:else if link.icon?.kind === 'image'}
		<img class="icon" src={link.icon.src} alt="" width="20" height="20" />
	{:else if link.icon?.kind === 'letter'}
		<span class="icon letter" aria-hidden="true">{link.icon.letter}</span>
	{/if}
	<span class="label">{link.label}</span>
	{#if link.code !== undefined}
		<code>{link.code}</code>
	{/if}
	{#if link.time !== undefined}
		<time datetime={link.time.toISOString()}>
			{relativeTime(link.time, locale, now)}
		</time>
	{/if}
{/snippet}

<div class="block" class:tiles={layout === 'tiles'}>
	<h3>{title}</h3>
	{#if links.length === 0}
		<p class="empty">{empty}</p>
	{:else}
		<ul>
			{#each links as link (link.id)}
				<li>
					{#if link.external}
						<a href={link.href} target="_blank" rel="external noopener noreferrer">
							{@render content(link)}
						</a>
					{:else}
						<a href={localizedHref(link.href as AppPath)}>{@render content(link)}</a>
					{/if}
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
		gap: 0.4rem;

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
			margin: 0;
			padding: 0;
			list-style: none;

			> li > a {
				display: flex;
				align-items: center;
				gap: 0.6rem;
				min-height: vars.$touchTarget;
				padding: 0.25rem 0.4rem;
				font-size: vars.$fontSizeMd;
				color: clr.$textPrimaryColor;
				text-decoration: none;
				border-radius: vars.$radius;

				&:hover {
					background-color: clr.$surfaceHoverColor;
				}

				> .icon {
					flex: none;
					width: 1.25rem;
					height: 1.25rem;
					object-fit: contain;
				}

				> .module {
					display: inline-grid;
					place-items: center;
					color: clr.$accentColor;
				}

				> .letter {
					display: inline-grid;
					place-items: center;
					font-size: vars.$fontSizeXs;
					color: clr.$textSecondaryColor;
					border: 1px solid clr.$borderSubtleColor;
					border-radius: vars.$radius;
				}

				> .label {
					flex: 1;
					min-width: 0;
					overflow: hidden;
					text-overflow: ellipsis;
					white-space: nowrap;
				}

				> code {
					font-size: vars.$fontSizeXs;
					color: clr.$textSecondaryColor;
				}

				> time {
					flex: none;
					font-size: vars.$fontSizeXs;
					color: clr.$textMutedColor;
				}
			}
		}
	}

	// Shortcuts stand side by side as framed tiles, as many in a row as fit.
	.block.tiles > ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
		gap: 0.5rem;

		> li > a {
			padding: 0.35rem 0.7rem;
			border: 1px solid clr.$borderSubtleColor;

			&:hover {
				border-color: clr.$accentMutedColor;
			}
		}
	}

	// A mouse needs no touch sized rows, and the cards stay short.
	@media (pointer: fine) {
		.block > ul > li > a {
			min-height: 2rem;
		}

		.block.tiles > ul > li > a {
			min-height: 2.4rem;
		}
	}
</style>
