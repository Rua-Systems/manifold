<script lang="ts">
	import CloseIcon from '#lib/components/icons/CloseIcon.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getNotifications } from '#lib/state/notifications.svelte.ts';
	import type { NotificationKind } from '#lib/types/notification.ts';
	import { motionDuration } from '#lib/utils/motion.ts';
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';

	const LABELS: Record<NotificationKind, () => string> = {
		notice: m.notification_notice,
		confirm: m.notification_confirm,
		fault: m.notification_fault
	};

	const store = getNotifications();
</script>

<div class="stack" aria-live="polite" aria-atomic="false">
	{#each store.items as item (item.id)}
		<div
			class="toast {item.kind}"
			animate:flip={{ duration: motionDuration(220) }}
			transition:fly={{ x: 28, duration: motionDuration(260), easing: cubicOut }}
		>
			<div class="text">
				<p class="label">++ {LABELS[item.kind]()} ++</p>
				<p class="message">{item.message}</p>
			</div>
			<button
				type="button"
				aria-label={m.notification_dismiss()}
				onclick={() => store.dismiss(item.id)}
			>
				<CloseIcon size="0.9rem" />
			</button>
		</div>
	{/each}
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/variables' as vars;

	.stack {
		position: fixed;
		right: clamp(0.9rem, 2.5vw, 1.5rem);
		bottom: clamp(0.9rem, 2.5vw, 1.5rem);
		z-index: vars.$zIndexToast;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		width: min(22rem, calc(100vw - 1.8rem));
		pointer-events: none;
	}

	.toast {
		display: flex;
		align-items: flex-start;
		gap: 0.8rem;
		padding: 0.85rem 0.9rem;
		background-color: clr.$panelColor;
		border: 1px solid clr.$borderSubtleColor;
		border-left: 2px solid clr.$textMutedColor;
		border-radius: vars.$radius;
		box-shadow: vars.$shadowMedium;
		backdrop-filter: blur(12px);
		pointer-events: auto;

		> .text {
			flex: 1;
			min-width: 0;

			> .label {
				font-size: vars.$fontSize2xs;
				letter-spacing: vars.$trackingSigil;
				text-transform: uppercase;
				color: clr.$textMutedColor;
			}

			> .message {
				margin-top: 0.35rem;
				font-size: vars.$fontSizeSm;
				line-height: 1.5;
				color: clr.$textSecondaryColor;
				overflow-wrap: anywhere;
			}
		}

		> button {
			flex: none;
			display: flex;
			align-items: center;
			justify-content: center;
			width: vars.$touchTarget;
			height: vars.$touchTarget;
			margin: -0.7rem -0.6rem -0.7rem 0;
			padding: 0;
			color: clr.$textMutedColor;
			background-color: transparent;
			border: 0;
			cursor: pointer;
			transition: color vars.$durationFast vars.$easeStandard;

			&:hover {
				color: clr.$textPrimaryColor;
			}
		}

		&.confirm {
			border-left-color: clr.$accentColor;

			> .text > .label {
				color: clr.$accentColor;
			}
		}

		&.fault {
			border-left-color: clr.$errorColor;

			> .text > .label {
				color: clr.$errorColor;
			}
		}
	}
</style>
