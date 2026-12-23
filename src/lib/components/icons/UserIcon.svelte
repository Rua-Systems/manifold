<script lang="ts">
	import User from '@lucide/svelte/icons/user';

	interface Props {
		size?: string;
	}

	let { size = '1.4rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<User {size} style="display: block" aria-hidden="true" />
