<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import DonutChart from '#lib/components/charts/DonutChart.svelte';
	import Meter from '#lib/components/charts/Meter.svelte';
	import SeriesChart from '#lib/components/charts/SeriesChart.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { DashboardDay, DashboardPart } from '#lib/types/dashboard.ts';
	import type { UsageReport } from '#lib/types/usage.ts';
	import { formatBytes, formatSeconds } from '#lib/utils/format.ts';
	import { relativeTime } from '#lib/utils/time.ts';
	import type { UsageTableSection } from './types';
	import UsageTable from './UsageTable.svelte';

	interface Props {
		report: UsageReport;
		/** The stored bytes of each measured day, oldest first. */
		history: DashboardDay[];
		historyDays: number;
	}

	let { report, history, historyDays }: Props = $props();

	/** How many tables get a part of their own in the ring; the rest is one neutral part. */
	const LARGEST_TABLES = 4;

	let measuring = $state(false);

	const locale = $derived(getLocale());
	const numberFormat = $derived(new Intl.NumberFormat(locale));
	/** In UTC, so the server's text and the browser's agree whatever their time zones. */
	const timeFormat = $derived(
		new Intl.DateTimeFormat(locale, { timeStyle: 'medium', timeZone: 'UTC' })
	);

	const contentSections: UsageTableSection[] = $derived(
		report.content.map((group) => ({ id: group.id, label: group.label, rows: group.items }))
	);
	const fileSections: UsageTableSection[] = $derived([
		{
			id: 'files',
			label: null,
			rows: report.files.map((item) => ({ ...item, id: item.owner }))
		}
	]);
	const tableSections: UsageTableSection[] = $derived([
		{
			id: 'tables',
			label: null,
			rows: report.database.tables.map((table) => ({
				id: table.name,
				label: table.name,
				count: table.rows,
				bytes: table.bytes
			}))
		}
	]);

	const tableParts: DashboardPart[] = $derived.by(() => {
		const sorted = [...report.database.tables].sort(
			(first, second) => second.bytes - first.bytes
		);
		const parts: DashboardPart[] = sorted.slice(0, LARGEST_TABLES).map((table) => ({
			id: table.name,
			label: table.name,
			value: table.bytes
		}));
		const rest = sorted.slice(LARGEST_TABLES).reduce((sum, table) => sum + table.bytes, 0);
		if (rest > 0) {
			parts.push({
				id: 'other',
				label: m.dashboard_storage_other(),
				value: rest,
				neutral: true
			});
		}
		return parts;
	});

	/** Measures again in place; without JavaScript the form reloads the page instead. */
	async function measureAgain(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		measuring = true;
		try {
			await refreshAll();
		} finally {
			measuring = false;
		}
	}
</script>

<div class="measured">
	<p>
		{m.usage_measured({ time: `${timeFormat.format(report.measuredAt)} UTC` })}
	</p>
	<form method="GET" onsubmit={measureAgain}>
		<button type="submit" disabled={measuring} aria-busy={measuring}>
			{m.usage_refresh()}
		</button>
	</form>
</div>
<section class="section" aria-labelledby="usageOverviewHeading">
	<h2 id="usageOverviewHeading">{m.usage_overview()}</h2>
	<dl class="readouts">
		<div class="readout">
			<dt>{m.usage_database()}</dt>
			<dd class="value">{formatBytes(report.database.bytes, locale)}</dd>
		</div>
		<div class="readout">
			<dt>{m.usage_files()}</dt>
			<dd class="value">{formatBytes(report.storage.uploadBytes, locale)}</dd>
			<dd class="detail">
				{m.usage_upload_count({ count: numberFormat.format(report.storage.uploadFiles) })}
			</dd>
		</div>
		<div class="readout">
			<dt>{m.usage_disk()}</dt>
			{#if report.storage.diskFreeBytes !== null && report.storage.diskBytes !== null}
				<dd class="value">{formatBytes(report.storage.diskFreeBytes, locale)}</dd>
				<dd class="detail">
					{m.usage_disk_detail({ total: formatBytes(report.storage.diskBytes, locale) })}
				</dd>
			{:else}
				<dd class="detail">{m.usage_disk_unknown()}</dd>
			{/if}
		</div>
		<div class="readout">
			<dt>{m.usage_memory()}</dt>
			<dd class="value">{formatBytes(report.process.rssBytes, locale)}</dd>
		</div>
	</dl>
	<div class="charts">
		<div class="panel">
			<SeriesChart
				id="usageHistory"
				title={m.dashboard_storage_history({ days: historyDays })}
				series={[{ id: 'stored', label: m.dashboard_storage_stored(), days: history }]}
				unit="bytes"
				empty={m.dashboard_storage_history_empty()}
				height={170}
			/>
		</div>
		<div class="panel">
			<DonutChart
				id="usageTables"
				title={m.usage_largest_tables()}
				parts={tableParts}
				unit="bytes"
				empty={m.dashboard_chart_none()}
			/>
			{#if report.storage.diskFreeBytes !== null && report.storage.diskBytes !== null}
				<Meter
					id="usageDisk"
					label={m.dashboard_disk()}
					value={report.storage.diskBytes - report.storage.diskFreeBytes}
					total={report.storage.diskBytes}
				/>
			{/if}
		</div>
	</div>
</section>
<div class="tables">
	<section class="section" aria-labelledby="usageContentHeading">
		<h2 id="usageContentHeading">{m.usage_content()}</h2>
		<p class="lead">{m.usage_content_lead()}</p>
		<UsageTable
			caption={m.usage_content()}
			kindLabel={m.usage_kind()}
			countLabel={m.usage_count()}
			sections={contentSections}
		/>
	</section>
	<section class="section" aria-labelledby="usageFilesHeading">
		<h2 id="usageFilesHeading">{m.usage_files()}</h2>
		<p class="lead">{m.usage_files_lead()}</p>
		{#if report.files.length === 0}
			<p class="empty">{m.usage_files_empty()}</p>
		{:else}
			<UsageTable
				caption={m.usage_files()}
				kindLabel={m.usage_owner()}
				countLabel={m.usage_count()}
				sections={fileSections}
			/>
		{/if}
	</section>
	<section class="section" aria-labelledby="usageDatabaseHeading">
		<h2 id="usageDatabaseHeading">{m.usage_database()}</h2>
		<p class="lead">{m.usage_database_lead()}</p>
		<UsageTable
			caption={m.usage_database()}
			kindLabel={m.usage_table()}
			countLabel={m.usage_rows()}
			sections={tableSections}
		/>
	</section>
	<section class="section" aria-labelledby="usageServerHeading">
		<h2 id="usageServerHeading">{m.usage_server()}</h2>
		<dl class="record">
			<div class="row">
				<dt>{m.usage_version()}</dt>
				<dd>{report.process.version}</dd>
			</div>
			<div class="row">
				<dt>{m.usage_node()}</dt>
				<dd>{report.process.nodeVersion}</dd>
			</div>
			<div class="row">
				<dt>{m.usage_started()}</dt>
				<dd>
					<time datetime={report.process.startedAt.toISOString()}>
						{relativeTime(report.process.startedAt, locale, report.measuredAt)}
					</time>
				</dd>
			</div>
			<div class="row">
				<dt>{m.usage_memory()}</dt>
				<dd>{formatBytes(report.process.rssBytes, locale)}</dd>
			</div>
			<div class="row">
				<dt>{m.usage_heap()}</dt>
				<dd>
					{m.usage_heap_detail({
						used: formatBytes(report.process.heapUsedBytes, locale),
						total: formatBytes(report.process.heapTotalBytes, locale)
					})}
				</dd>
			</div>
			<div class="row">
				<dt>{m.usage_cpu()}</dt>
				<dd>{formatSeconds(report.process.cpuSeconds, locale)}</dd>
			</div>
		</dl>
	</section>
</div>

<style lang="scss">
	@use '../../../styles/colors' as clr;
	@use '../../../styles/forms' as forms;
	@use '../../../styles/surfaces' as surfaces;
	@use '../../../styles/variables' as vars;

	.measured {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.8rem;
		margin-bottom: 1.6rem;

		> p {
			font-size: vars.$fontSizeSm;
			color: clr.$textMutedColor;
		}

		> form > button {
			@include forms.framedButton;
		}
	}

	// The tables stand in two columns where both fit; a table stays whole in its column.
	.tables {
		columns: 28rem 2;
		column-gap: 2.5rem;

		> .section {
			break-inside: avoid;
		}
	}

	.charts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		gap: 0.6rem;

		> .panel {
			@include surfaces.card;
			@include surfaces.cornerMarks;
			display: flex;
			flex-direction: column;
			gap: 1rem;
			min-width: 0;
			padding: 0.9rem 1rem 1rem;
		}
	}

	.section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		margin-bottom: 2.6rem;

		> h2 {
			display: flex;
			align-items: center;
			gap: 0.9rem;
			font-size: vars.$fontSizeXs;
			letter-spacing: vars.$trackingWidest;
			text-transform: uppercase;
			color: clr.$accentColor;

			&::after {
				content: '';
				flex: 1;
				height: 1px;
				background-color: clr.$borderSubtleColor;
			}
		}

		> .lead {
			font-family: vars.$proseFont;
			font-size: vars.$fontSizeLead;
			color: clr.$textSecondaryColor;
		}

		> .empty {
			font-size: vars.$fontSizeMd;
			color: clr.$textMutedColor;
		}
	}

	.readouts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: 0.6rem;
		margin: 0;

		> .readout {
			display: flex;
			flex-direction: column;
			gap: 0.3rem;
			padding: 0.8rem 0.9rem;
			@include surfaces.card;
			@include surfaces.cornerMarks;

			> dt {
				font-size: vars.$fontSize2xs;
				letter-spacing: vars.$trackingWider;
				text-transform: uppercase;
				color: clr.$textMutedColor;
			}

			> dd {
				margin: 0;
			}

			> .value {
				font-size: vars.$fontSizeXl;
				font-variant-numeric: tabular-nums;
				color: clr.$textPrimaryColor;
			}

			> .detail {
				font-size: vars.$fontSizeXs;
				color: clr.$textSecondaryColor;
			}
		}
	}

	.record {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		margin: 0;

		> .row {
			display: grid;
			grid-template-columns: 11rem 1fr;
			gap: 1rem;

			> dt {
				font-size: vars.$fontSizeXs;
				letter-spacing: vars.$trackingWider;
				text-transform: uppercase;
				color: clr.$textMutedColor;
			}

			> dd {
				margin: 0;
				font-size: vars.$fontSizeMd;
				color: clr.$textSecondaryColor;
			}
		}
	}

	@media (max-width: vars.$mobileMax) {
		.record > .row {
			grid-template-columns: 1fr;
			gap: 0.2rem;
		}
	}
</style>
