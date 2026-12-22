<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';

	interface Props {
		size?: string;
	}

	let { size = '1.1rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<Trash2 {size} style="display: block" aria-hidden="true" />
