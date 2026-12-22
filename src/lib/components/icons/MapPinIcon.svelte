<script lang="ts">
	import MapPin from '@lucide/svelte/icons/map-pin';

	interface Props {
		size?: string;
	}

	let { size = '1.2rem' }: Props = $props();
</script>

<!-- A block, as the buttons that hold it expect: an inline icon would sit on the text baseline. -->
<MapPin {size} style="display: block" aria-hidden="true" />
