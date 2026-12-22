import { moduleDashboards, moduleTables } from '#lib/modules/registry.server.ts';
import { m } from '#lib/paraglide/messages.js';
import type {
	Dashboard,
	DashboardCard,
	DashboardDay,
	DashboardLink,
	DashboardNotice,
	DashboardPart,
	DashboardTile,
	ModuleDashboard
} from '#lib/types/dashboard.ts';
import {
	ACTIVITY_DAYS,
	addDays,
	CHART_DAYS,
	fillDays,
	latestDays,
	startOfLastDays
} from '#lib/utils/days.ts';
import { and, count, eq, getTableName, gt, gte, isNull, lte, or, sql } from 'drizzle-orm';
import { credentialSummaries } from './api/credentials';
import { getDb } from './db';
import { apiKey, auditEvent, file, session } from './db/schema';
import { usageSummary, type UsageSummary } from './usage/report';
import { listUsageSamples } from './usage/samples';

// The dashboard: the modules' tiles and cards in sidebar order, the cards the modules share
// (activity, the grid of days, the latest records), then the core's cards on access and storage.

const FAILED_SIGN_IN_DAYS = 7;
const RECENT_LINKS = 7;
/** An API key that ends within these days is brought to the owner's attention. */
export const KEY_EXPIRY_WARNING_DAYS = 14;
const STORAGE_HISTORY_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

function emptyDays(length: number, now: Date): DashboardDay[] {
	return fillDays([], length, now);
}

async function failedSignInsPerDay(now: Date): Promise<DashboardDay[]> {
	const day = sql<string>`to_char(${auditEvent.occurredAt} at time zone 'UTC', 'YYYY-MM-DD')`;
	const rows = await getDb()
		.select({ day, count: count() })
		.from(auditEvent)
		.where(
			and(
				eq(auditEvent.action, 'auth.sign_in_failed'),
				gte(auditEvent.occurredAt, startOfLastDays(FAILED_SIGN_IN_DAYS, now))
			)
		)
		.groupBy(day);
	return fillDays(rows, FAILED_SIGN_IN_DAYS, now);
}

/**
 * Signed in browsers as a tile; working API keys and module tokens, failed sign ins and whatever
 * needs the owner's attention as a card.
 */
async function access(
	now: Date,
	moduleNotices: DashboardNotice[]
): Promise<{ tile: DashboardTile; card: DashboardCard }> {
	const working = and(
		isNull(apiKey.revokedAt),
		or(isNull(apiKey.expiresAt), gt(apiKey.expiresAt, now))
	);
	const [[sessions], [keys], [expiring], tokens, failures] = await Promise.all([
		getDb().select({ value: count() }).from(session).where(gt(session.expiresAt, now)),
		getDb().select({ value: count() }).from(apiKey).where(working),
		getDb()
			.select({ value: count() })
			.from(apiKey)
			.where(
				and(
					working,
					lte(
						apiKey.expiresAt,
						new Date(now.getTime() + KEY_EXPIRY_WARNING_DAYS * DAY_MS)
					)
				)
			),
		credentialSummaries(),
		failedSignInsPerDay(now)
	]);

	const notices: DashboardNotice[] = [];
	if (expiring.value > 0) {
		notices.push({
			id: 'api_keys_expiring',
			level: 'warning',
			text: m.dashboard_notice_keys_expiring({
				count: expiring.value,
				days: KEY_EXPIRY_WARNING_DAYS
			}),
			href: '/settings/api-keys'
		});
	}
	notices.push(...moduleNotices);

	return {
		tile: {
			id: 'access',
			label: m.dashboard_tile_sessions(),
			href: '/settings/security',
			value: sessions.value,
			unit: 'count',
			detail: m.dashboard_access_keys({ count: keys.value })
		},
		card: {
			id: 'access',
			title: m.dashboard_access(),
			href: '/settings/security',
			blocks: [
				{
					kind: 'stats',
					stats: [
						{
							id: 'api_keys',
							label: m.dashboard_api_keys(),
							value: keys.value,
							unit: 'count'
						},
						...tokens
					]
				},
				{
					kind: 'days',
					id: 'failed_sign_ins',
					title: m.dashboard_failed_sign_ins(),
					days: failures
				},
				{
					kind: 'notices',
					id: 'attention',
					title: m.dashboard_attention(),
					notices,
					empty: m.dashboard_attention_empty()
				}
			]
		}
	};
}

/** The modules' activity added up: who wrote over the last weeks, and how much each day. */
function activityCards(modules: ModuleDashboard[], now: Date): DashboardCard[] {
	let owner = emptyDays(ACTIVITY_DAYS, now);
	let agents = emptyDays(ACTIVITY_DAYS, now);
	for (const module of modules) {
		if (module.activity !== undefined) {
			owner = addDays(owner, module.activity.owner);
			agents = addDays(agents, module.activity.agents);
		}
	}
	return [
		{
			id: 'activity',
			title: m.dashboard_activity(),
			blocks: [
				{
					kind: 'series',
					id: 'writes',
					title: m.dashboard_activity_title(),
					unit: 'count',
					series: [
						{
							id: 'owner',
							label: m.dashboard_activity_owner(),
							days: latestDays(owner, CHART_DAYS)
						},
						{
							id: 'agents',
							label: m.dashboard_activity_agents(),
							days: latestDays(agents, CHART_DAYS)
						}
					],
					empty: m.dashboard_chart_none()
				}
			]
		},
		{
			id: 'heat',
			title: m.dashboard_heat(),
			blocks: [
				{
					kind: 'heat',
					id: 'writes',
					title: m.dashboard_heat_title(),
					days: addDays(owner, agents)
				}
			]
		}
	];
}

/** The latest records of every module in one list, newest first. */
function recentCard(modules: ModuleDashboard[]): DashboardCard {
	const links: DashboardLink[] = modules
		.flatMap((module) => module.recent ?? [])
		.sort((first, second) => (second.time?.getTime() ?? 0) - (first.time?.getTime() ?? 0))
		.slice(0, RECENT_LINKS);
	return {
		id: 'recent',
		title: m.dashboard_recent(),
		blocks: [
			{
				kind: 'links',
				id: 'recent',
				title: m.dashboard_recent_title(),
				links,
				empty: m.dashboard_recent_empty()
			}
		]
	};
}

/**
 * What the stored data is made of: the modules that declare their tables, the uploaded files, and
 * the rest of the app's tables. The database's own overhead is left out, so the split shows the
 * owner's data even on a new installation.
 */
function storageParts(summary: UsageSummary): DashboardPart[] {
	const remaining = new Map(summary.tableBytes);
	const take = (names: string[]): number => {
		let bytes = 0;
		for (const name of names) {
			bytes += remaining.get(name) ?? 0;
			remaining.delete(name);
		}
		return bytes;
	};
	const parts: DashboardPart[] = moduleTables().map((module) => ({
		id: module.id,
		label: module.label,
		value: take(module.tables)
	}));
	parts.push({
		id: 'uploads',
		label: m.usage_files(),
		value: summary.uploadBytes + take([getTableName(file)])
	});
	let rest = 0;
	for (const bytes of remaining.values()) {
		rest += bytes;
	}
	parts.push({ id: 'other', label: m.dashboard_storage_other(), value: rest, neutral: true });
	return parts;
}

async function storageCard(summary: UsageSummary, now: Date): Promise<DashboardCard> {
	const samples = await listUsageSamples(STORAGE_HISTORY_DAYS, now);
	const card: DashboardCard = {
		id: 'storage',
		title: m.dashboard_storage(),
		href: '/settings/usage',
		blocks: [
			{
				kind: 'parts',
				id: 'kept',
				title: m.dashboard_storage_parts(),
				unit: 'bytes',
				parts: storageParts(summary),
				empty: m.dashboard_chart_none()
			}
		]
	};
	if (summary.disk !== null) {
		card.blocks.push({
			kind: 'meter',
			id: 'disk',
			label: m.dashboard_disk(),
			value: summary.disk.totalBytes - summary.disk.freeBytes,
			total: summary.disk.totalBytes
		});
	}
	card.blocks.push({
		kind: 'series',
		id: 'history',
		title: m.dashboard_storage_history({ days: STORAGE_HISTORY_DAYS }),
		unit: 'bytes',
		series: [
			{
				id: 'stored',
				label: m.dashboard_storage_stored(),
				days: samples.map((sample) => ({
					day: sample.day,
					value: sample.databaseBytes + sample.uploadBytes
				}))
			}
		],
		empty: m.dashboard_storage_history_empty()
	});
	return card;
}

export async function loadDashboard(now = new Date()): Promise<Dashboard> {
	const [modules, summary] = await Promise.all([moduleDashboards(now), usageSummary(now)]);
	const [accessParts, storage] = await Promise.all([
		access(
			now,
			modules.flatMap((module) => module.notices ?? [])
		),
		storageCard(summary, now)
	]);
	return {
		generatedAt: now,
		server: summary.process,
		tiles: [...modules.flatMap((module) => module.tiles ?? []), accessParts.tile],
		cards: [
			...activityCards(modules, now),
			storage,
			...modules.flatMap((module) => module.cards ?? []),
			recentCard(modules),
			accessParts.card
		]
	};
}
