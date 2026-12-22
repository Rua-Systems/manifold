<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Snippet } from 'svelte';

	interface Props {
		/** What is missing, in a sentence. */
		text: string;
		/** The one thing to do about it, such as a link that creates the first record. */
		children?: Snippet;
	}

	let { text, children }: Props = $props();
</script>

<div class="empty">
	<p class="sigil" aria-hidden="true">++ {m.empty_sigil()} ++</p>
	<p class="text">{text}</p>
	{#if children}
		<div class="action">
			{@render children()}
		</div>
	{/if}
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/forms' as forms;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	// A dashed frame where the records would be, so an empty page does not read as a broken one.
	.empty {
		@include surfaces.cornerMarks;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
		padding: 1.4rem 1.5rem;
		border: 1px dashed clr.$borderSubtleColor;
		border-radius: vars.$radius;

		> .sigil {
			@include forms.sigil;
		}

		> .text {
			@include forms.lead;
			max-width: 60ch;
		}

		> .action {
			display: flex;
			flex-wrap: wrap;
			gap: 0.6rem;
			margin-top: 0.5rem;

			> :global(a) {
				@include forms.framedButton;
				text-decoration: none;
			}
		}
	}
</style>
