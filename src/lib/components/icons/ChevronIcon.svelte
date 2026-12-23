<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	interface Props {
		size?: string;
	}

	let { size = '1.2rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<ChevronRight {size} style="display: block" aria-hidden="true" />
