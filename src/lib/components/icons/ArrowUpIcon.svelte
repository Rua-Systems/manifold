<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';

	interface Props {
		size?: string;
	}

	let { size = '1.1rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<ArrowUp {size} style="display: block" aria-hidden="true" />
