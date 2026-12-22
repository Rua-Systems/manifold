<script lang="ts">
	import { KEY_EXPIRY_WARNING_DAYS } from '#lib/constants.ts';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import EmptyState from '#lib/components/EmptyState/EmptyState.svelte';
	import type { SubmitFunction } from '$app/forms';
	import ConfirmDialog from '#lib/components/ConfirmDialog/ConfirmDialog.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { getNotifications } from '#lib/state/notifications.svelte.ts';
	import type { ApiKeyView } from '#lib/types/api-keys.ts';
	import { relativeTime } from '#lib/utils/time.ts';

	interface Props {
		keys: ApiKeyView[];
		/** Ids of the keys with a copy in the vault, which revoking deletes. */
		copies: string[];
		/** The memory categories each limited key reaches, by key id. */
		memoryLimits: Record<string, string[]>;
	}

	let { keys, copies, memoryLimits }: Props = $props();

	const notifications = getNotifications();

	let revokeOpen = $state(false);
	let revoking = $state<ApiKeyView | null>(null);
	let deleteOpen = $state(false);
	let deleting = $state<ApiKeyView | null>(null);

	const dateFormat = $derived(
		new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeZone: 'UTC' })
	);

	const DAY_MS = 24 * 60 * 60 * 1000;

	function status(key: ApiKeyView): 'active' | 'expiring' | 'revoked' | 'expired' {
		if (key.revokedAt !== null) {
			return 'revoked';
		}
		if (key.expiresAt === null) {
			return 'active';
		}
		const left = key.expiresAt.getTime() - Date.now();
		if (left <= 0) {
			return 'expired';
		}
		if (left <= KEY_EXPIRY_WARNING_DAYS * DAY_MS) {
			return 'expiring';
		}
		return 'active';
	}

	const STATUS_LABELS = {
		active: m.api_keys_status_active,
		expiring: m.api_keys_status_expiring,
		revoked: m.api_keys_status_revoked,
		expired: m.api_keys_status_expired
	};

	function revokeMessage(key: ApiKeyView | null): string {
		if (key === null) {
			return '';
		}
		if (copies.includes(key.id)) {
			return m.api_keys_revoke_confirm_copy({ name: key.name });
		}
		return m.api_keys_revoke_confirm({ name: key.name });
	}

	function deleteMessage(key: ApiKeyView | null): string {
		if (key === null) {
			return '';
		}
		if (copies.includes(key.id)) {
			return m.api_keys_delete_confirm_copy({ name: key.name });
		}
		return m.api_keys_delete_confirm({ name: key.name });
	}

	function startRevoke(key: ApiKeyView): void {
		revoking = key;
		revokeOpen = true;
	}

	function startDelete(key: ApiKeyView): void {
		deleting = key;
		deleteOpen = true;
	}

	/** Revoking and deleting answer alike: a notice, then the list again. */
	const confirmResult: SubmitFunction = () => {
		revokeOpen = false;
		deleteOpen = false;
		return async ({ result, update }) => {
			if (result.type === 'success' && typeof result.data?.message === 'string') {
				notifications.confirm(result.data.message);
			}
			if (result.type === 'failure' && typeof result.data?.message === 'string') {
				notifications.fault(result.data.message);
			}
			await update();
		};
	};
</script>

{#if keys.length === 0}
	<EmptyState text={m.api_keys_empty()} />
{:else}
	<ul class="keys" aria-label={m.api_keys_title()}>
		{#each keys as key (key.id)}
			{@const keyState = status(key)}
			<li class="card {keyState}">
				<div class="text">
					<p class="name">
						{key.name}
						<span class="state">
							{#if keyState === 'expiring'}
								<TriangleAlert size={12} aria-hidden="true" />
							{/if}
							{STATUS_LABELS[keyState]()}
						</span>
					</p>
					<p class="prefix"><code>mfd_{key.prefix}_…</code></p>
					<p class="scopes">
						{#each key.scopes as scope (scope)}
							<code>{scope}</code>
						{/each}
					</p>
					{#if (memoryLimits[key.id] ?? []).length > 0}
						<p class="limits">
							{m.api_keys_memory_limited({
								categories: memoryLimits[key.id].join(', ')
							})}
						</p>
					{/if}
					<p class="meta">
						{key.expiresAt === null
							? m.api_keys_no_expiry()
							: m.api_keys_expires_on({ date: dateFormat.format(key.expiresAt) })}
						·
						{key.lastUsedAt === null
							? m.api_keys_never_used()
							: m.api_keys_last_used({
									time: relativeTime(key.lastUsedAt, getLocale()),
									ip: key.lastUsedIp ?? m.security_unknown()
								})}
						{#if copies.includes(key.id)}
							· {m.api_keys_vault_copy()}
						{/if}
					</p>
				</div>
				<div class="actions">
					{#if keyState === 'active'}
						<button
							type="button"
							class="action"
							aria-label={m.api_keys_revoke_named({ name: key.name })}
							onclick={() => startRevoke(key)}
						>
							{m.api_keys_revoke()}
						</button>
					{/if}
					<button
						type="button"
						class="action"
						aria-label={m.api_keys_delete_named({ name: key.name })}
						onclick={() => startDelete(key)}
					>
						{m.common_delete()}
					</button>
				</div>
			</li>
		{/each}
	</ul>
{/if}

<ConfirmDialog
	bind:open={revokeOpen}
	id="apiKeyRevoke"
	title={m.api_keys_revoke_title()}
	message={revokeMessage(revoking)}
	action="?/revoke"
	fields={{ id: revoking?.id ?? '' }}
	confirmLabel={m.api_keys_revoke()}
	onresult={confirmResult}
/>
<ConfirmDialog
	bind:open={deleteOpen}
	id="apiKeyDelete"
	title={m.api_keys_delete_title()}
	message={deleteMessage(deleting)}
	action="?/delete"
	fields={{ id: deleting?.id ?? '' }}
	confirmLabel={m.common_delete()}
	onresult={confirmResult}
/>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/forms' as forms;
	@use '../../../styles/variables' as vars;

	.keys {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.card {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.8rem 0.9rem;
		background-color: clr.$surfaceColor;
		border: 1px solid clr.$borderSubtleColor;
		border-radius: vars.$radius;

		&.revoked,
		&.expired {
			opacity: 0.65;
		}

		> .text {
			display: flex;
			flex: 1;
			flex-direction: column;
			gap: 0.3rem;
			min-width: 0;

			> .name {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.6rem;
				font-size: vars.$fontSizeLg;
				color: clr.$textPrimaryColor;

				> .state {
					display: inline-flex;
					align-items: center;
					gap: 0.3rem;
					font-size: vars.$fontSize2xs;
					letter-spacing: vars.$trackingWider;
					text-transform: uppercase;
					color: clr.$successColor;
				}
			}

			> .prefix > code {
				font-size: vars.$fontSizeSm;
				color: clr.$textSecondaryColor;
			}

			> .scopes {
				display: flex;
				flex-wrap: wrap;
				gap: 0.3rem;

				> code {
					padding: 0.1rem 0.4rem;
					font-size: vars.$fontSizeXs;
					color: clr.$textSecondaryColor;
					border: 1px solid clr.$borderSubtleColor;
					border-radius: vars.$radius;
				}
			}

			> .limits {
				font-size: vars.$fontSizeXs;
				color: clr.$textSecondaryColor;
			}

			> .meta {
				font-size: vars.$fontSizeXs;
				color: clr.$textMutedColor;
			}
		}

		> .actions {
			display: flex;
			flex: none;
			gap: 0.2rem;

			> .action {
				@include forms.quietButton;
				padding-inline: 0.5rem;

				&:hover:not(:disabled) {
					color: clr.$errorColor;
				}
			}
		}
	}

	.card.expiring > .text > .name > .state {
		color: clr.$warningColor;
	}

	.card.revoked > .text > .name > .state,
	.card.expired > .text > .name > .state {
		color: clr.$errorColor;
	}

	@media (max-width: vars.$mobileMax) {
		.card {
			flex-wrap: wrap;

			> .actions {
				justify-content: flex-end;
				width: 100%;
				padding-top: 0.4rem;
				border-top: 1px solid clr.$borderMutedColor;
			}
		}
	}
</style>
