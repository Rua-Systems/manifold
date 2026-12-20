<script lang="ts">
	import ManifoldLogo from '#lib/components/ManifoldLogo/ManifoldLogo.svelte';
	import { DEVELOPER_NAME, DEVELOPER_URL, PRODUCT_NAME } from '#lib/constants.ts';
	import { m } from '#lib/paraglide/messages.js';
</script>

<p class="credit">
	<span class="mark" aria-hidden="true">
		<ManifoldLogo />
	</span>
	<span class="text">
		{PRODUCT_NAME}{m.credit_after_product()}
		<a href={DEVELOPER_URL} target="_blank" rel="external noopener noreferrer">
			{DEVELOPER_NAME}
		</a>{m.credit_after_developer()}
	</span>
</p>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/variables' as vars;

	.credit {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: vars.$fontSize2xs;
		line-height: 1.5;
		letter-spacing: vars.$trackingWide;
		color: clr.$textMutedColor;

		> .mark {
			flex: none;
			width: 1.1rem;
			aspect-ratio: 500 / 434.9;
			color: clr.$textSecondaryColor;
		}

		> .text > a {
			color: clr.$textSecondaryColor;
			text-decoration: none;
			border-bottom: 1px solid clr.$accentMutedColor;
			transition:
				color vars.$durationFast vars.$easeStandard,
				border-color vars.$durationFast vars.$easeStandard;

			&:hover {
				color: clr.$accentColor;
				border-bottom-color: clr.$accentColor;
			}
		}
	}
</style>
