<script lang="ts">
	import ErrorPanel from '#lib/components/ErrorPanel/ErrorPanel.svelte';
</script>

<!-- Outside the app's own layout there is no page around the panel, so it takes the screen. -->
<div class="screen">
	<ErrorPanel />
</div>

<style lang="scss">
	.screen {
		display: flex;
		flex: 1;
		min-height: 100dvh;
	}
</style>
