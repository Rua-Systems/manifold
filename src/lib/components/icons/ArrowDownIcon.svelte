<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';

	interface Props {
		size?: string;
	}

	let { size = '1.1rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<ArrowDown {size} style="display: block" aria-hidden="true" />
