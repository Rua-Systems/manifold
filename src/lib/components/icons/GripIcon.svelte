<script lang="ts">
	import GripVertical from '@lucide/svelte/icons/grip-vertical';

	interface Props {
		size?: string;
	}

	let { size = '1.1rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<GripVertical {size} style="display: block" aria-hidden="true" />
