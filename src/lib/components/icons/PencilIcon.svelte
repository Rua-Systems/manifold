<script lang="ts">
	import Pencil from '@lucide/svelte/icons/pencil';

	interface Props {
		size?: string;
	}

	let { size = '1.1rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<Pencil {size} style="display: block" aria-hidden="true" />
