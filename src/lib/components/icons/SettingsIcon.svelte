<script lang="ts">
	import Settings from '@lucide/svelte/icons/settings';

	interface Props {
		size?: string;
	}

	let { size = '1.2rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<Settings {size} style="display: block" aria-hidden="true" />
