<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { relativeTime } from '#lib/utils/time.ts';

	interface Props {
		id: string;
		version?: number;
		createdAt?: Date;
		updatedAt?: Date;
	}

	let { id, version, createdAt, updatedAt }: Props = $props();

	const locale = $derived(getLocale());
	/** In UTC, so the server's text and the browser's agree whatever their time zones. */
	const dateFormat = $derived(
		new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
	);
</script>

<!-- The record's own facts in one line under the title, as a file card would carry them. -->
<span title={id}>{m.record_id({ id: id.slice(0, 8) })}</span>
{#if version !== undefined}
	<span>{m.record_version({ version })}</span>
{/if}
{#if createdAt !== undefined}
	<span>
		{m.record_created()}
		<time datetime={createdAt.toISOString()}>{dateFormat.format(createdAt)}</time>
	</span>
{/if}
{#if updatedAt !== undefined}
	<span>
		{m.record_updated()}
		<time datetime={updatedAt.toISOString()}>{relativeTime(updatedAt, locale)}</time>
	</span>
{/if}
