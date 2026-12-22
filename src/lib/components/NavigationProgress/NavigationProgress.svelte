<script lang="ts">
	import { navigating } from '$app/state';

	/** Navigations that finish sooner than this show no bar: a flash would only distract. */
	const DELAY_MS = 180;

	let shown = $state(false);

	$effect(() => {
		if (navigating.to === null) {
			shown = false;
			return;
		}
		const timer = setTimeout(() => {
			shown = true;
		}, DELAY_MS);
		return () => clearTimeout(timer);
	});
</script>

<!-- Rendered always and only painted while a page loads, so it never moves the layout. -->
<div class="progress" class:shown aria-hidden="true"><span></span></div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/variables' as vars;

	@keyframes travel {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(350%);
		}
	}

	.progress {
		position: fixed;
		top: 0;
		right: 0;
		left: 0;
		z-index: vars.$zIndexToast;
		height: 2px;
		overflow: hidden;
		pointer-events: none;
		opacity: 0;
		transition: opacity vars.$durationFast vars.$easeStandard;

		&.shown {
			opacity: 1;

			> span {
				animation: travel 1.1s vars.$easeStandard infinite;
			}
		}

		> span {
			display: block;
			width: 30%;
			height: 100%;
			background-color: clr.$accentColor;
		}
	}

	// Without motion the bar stands still across the top while the page loads.
	@media (prefers-reduced-motion: reduce) {
		.progress > span {
			width: 100%;
		}
	}
</style>
