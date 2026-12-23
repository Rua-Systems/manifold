import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { getDb } from '#lib/server/db/index.ts';
import { file } from '#lib/server/db/schema.ts';
import type { ModuleDashboard } from '#lib/types/dashboard.ts';
import { CHART_DAYS, fillDays, startOfLastDays } from '#lib/utils/days.ts';
import { formatBytes } from '#lib/utils/format.ts';
import { count, gte, sql } from 'drizzle-orm';
import { FILES_MODULE } from './constants';
import { fileTotals, recentFiles } from './library.server';

const RECENT_FILES = 5;

/** Files stored per day. A deleted file leaves no trace, so this counts the files that remain. */
async function filesPerDay(now: Date) {
	const day = sql<string>`to_char(${file.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
	const rows = await getDb()
		.select({ day, count: count() })
		.from(file)
		.where(gte(file.createdAt, startOfLastDays(CHART_DAYS, now)))
		.groupBy(day);
	return fillDays(rows, CHART_DAYS, now);
}

/** How many files there are, of which kind, how much room they take, and the latest ones. */
export async function filesDashboard(now = new Date()): Promise<ModuleDashboard> {
	const [totals, recent, added] = await Promise.all([
		fileTotals(),
		recentFiles(RECENT_FILES),
		filesPerDay(now)
	]);
	const kind = (id: string) => totals.byKind.get(id) ?? 0;
	return {
		tiles: [
			{
				id: 'files',
				label: m.dashboard_files(),
				href: '/files',
				module: FILES_MODULE,
				value: totals.files,
				unit: 'count',
				detail: formatBytes(totals.bytes, getLocale()),
				trend: { label: m.dashboard_files_added(), days: added }
			}
		],
		cards: [
			{
				id: 'files',
				title: m.files_title(),
				href: '/files',
				blocks: [
					{
						kind: 'parts',
						id: 'kinds',
						title: m.dashboard_files_kinds(),
						unit: 'count',
						parts: [
							{ id: 'images', label: m.files_kind_image(), value: kind('image') },
							{ id: 'pdf', label: m.files_kind_pdf(), value: kind('pdf') },
							{
								id: 'media',
								label: m.dashboard_files_media(),
								value: kind('audio') + kind('video')
							},
							{
								id: 'other',
								label: m.dashboard_files_other(),
								value: kind('text') + kind('other')
							}
						],
						empty: m.dashboard_files_empty()
					}
				]
			}
		],
		recent: recent.map((item) => ({
			id: item.id,
			label: item.name,
			href: `/files/view/${item.id}`,
			external: false,
			module: FILES_MODULE,
			time: item.createdAt
		}))
	};
}
