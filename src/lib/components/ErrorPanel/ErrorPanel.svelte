<script lang="ts">
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { localizedHref } from '#lib/utils/navigation.ts';
	import { pageTitle } from '#lib/utils/title.ts';

	/** What SvelteKit says for a status when the route gave no message of its own. */
	const DEFAULT_MESSAGES = ['Not Found', 'Unauthorized', 'Too Many Requests', 'Forbidden'];

	const missing = $derived(page.status === 404);
	/** A refusal, such as too many requests: the visitor can do something about it, the log cannot. */
	const refused = $derived(page.status < 500 && !missing);
	/** A message a route wrote for this case says more than the general text. */
	const own = $derived.by(() => {
		const message = page.error?.message ?? '';
		if (message === '' || DEFAULT_MESSAGES.includes(message)) {
			return '';
		}
		return message;
	});
	const title = $derived.by(() => {
		if (missing) {
			return m.error_not_found_title();
		}
		if (refused) {
			return m.error_refused_title();
		}
		return m.error_fault_title();
	});
	const text = $derived.by(() => {
		if (!missing && !refused) {
			return m.error_fault_text();
		}
		if (own !== '') {
			return own;
		}
		if (missing) {
			return m.error_not_found_text();
		}
		return m.error_refused_text();
	});
</script>

<svelte:head>
	<title>{pageTitle(page.data.organizationName, title)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="fault">
	<div class="panel">
		<p class="sigil">++ {m.error_sigil()} ++</p>
		<p class="status" aria-hidden="true">{page.status}</p>
		<h1>{title}</h1>
		<p class="text">{text}</p>
		{#if !missing && !refused && page.error?.message}
			<!-- The message carries the id the server logged the error under, which is what to quote. -->
			<p class="detail">{page.error.message}</p>
		{/if}
		<div class="actions">
			<!-- The start page leads a signed-in owner to the dashboard and anyone else to sign in. -->
			<a class="primary" href={localizedHref('/')}>{m.error_home()}</a>
			<button type="button" class="quiet" onclick={() => history.back()}>
				{m.error_back()}
			</button>
		</div>
	</div>
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/forms' as forms;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	.fault {
		display: grid;
		flex: 1;
		place-items: center;
		padding: 2rem 1.2rem;
	}

	.panel {
		@include surfaces.card;
		@include surfaces.cornerMarks(0.8rem);
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		width: min(34rem, 100%);
		padding: clamp(1.4rem, 5vw, 2.4rem);

		> .sigil {
			@include forms.sigil;
			color: clr.$errorColor;
		}

		// The number is decoration for the eye; the heading says the same in words.
		> .status {
			font-size: clamp(3.2rem, 14vw, 5.5rem);
			font-weight: 700;
			line-height: 1;
			letter-spacing: vars.$trackingTight;
			color: clr.$textPrimaryColor;
		}

		> h1 {
			font-size: vars.$fontSizeXl;
		}

		> .text {
			@include forms.lead;
		}

		> .detail {
			padding: 0.5rem 0.7rem;
			font-size: vars.$fontSizeSm;
			color: clr.$textSecondaryColor;
			overflow-wrap: anywhere;
			background-color: clr.$errorWashColor;
			border: 1px solid clr.$errorBorderColor;
			border-radius: vars.$radius;
		}

		> .actions {
			display: flex;
			flex-wrap: wrap;
			gap: 0.7rem;
			margin-top: 0.9rem;

			> .primary {
				@include forms.primaryButton;
				text-decoration: none;
			}

			> .quiet {
				@include forms.quietButton;
			}
		}
	}
</style>
