import { m } from '#lib/paraglide/messages.js';
import { getDb } from '#lib/server/db/index.ts';
import type { DashboardPart, ModuleDashboard } from '#lib/types/dashboard.ts';
import {
	ACTIVITY_DAYS,
	addDays,
	CHART_DAYS,
	latestDays,
	splitActivity,
	startOfLastDays
} from '#lib/utils/days.ts';
import { count, gte, sql } from 'drizzle-orm';
import { allMemoryCategories, memoryCountsByCategory } from './categories.server';
import { countMemories, listMemories, MEMORY_MODULE } from './memories.server';
import { countPrompts } from './prompts/prompts.server';
import { memoryRevision } from './schema.server';

const RECENT_MEMORIES = 5;
/** The categories the card ranks; a longer list would not fit beside the other cards. */
const RANKED_CATEGORIES = 6;

/** Revisions written per day and by whom: agents write most memories, the owner corrects them. */
async function revisionsPerDay(now: Date) {
	const day = sql<string>`to_char(${memoryRevision.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
	const owner = sql<boolean>`${memoryRevision.actorType} = 'owner'`;
	const rows = await getDb()
		.select({ day, owner, count: count() })
		.from(memoryRevision)
		.where(gte(memoryRevision.createdAt, startOfLastDays(ACTIVITY_DAYS, now)))
		.groupBy(day, owner);
	return splitActivity(rows, ACTIVITY_DAYS, now);
}

/** Memories per category, a subcategory's counted with its category, the fullest first. */
async function categoryBars(total: number): Promise<DashboardPart[]> {
	const [categories, counts] = await Promise.all([
		allMemoryCategories(),
		memoryCountsByCategory()
	]);
	const byTop = new Map<string, DashboardPart>();
	for (const category of categories) {
		if (category.parentId === null) {
			byTop.set(category.id, { id: category.id, label: category.name, value: 0 });
		}
	}
	let categorized = 0;
	for (const category of categories) {
		const bar = byTop.get(category.parentId ?? category.id);
		const held = counts[category.id] ?? 0;
		if (bar !== undefined) {
			bar.value += held;
			categorized += held;
		}
	}
	const bars = [...byTop.values()].filter((bar) => bar.value > 0);
	if (total > categorized) {
		bars.push({
			id: 'uncategorized',
			label: m.dashboard_memories_uncategorized(),
			value: total - categorized
		});
	}
	return bars
		.sort(
			(first, second) => second.value - first.value || first.label.localeCompare(second.label)
		)
		.slice(0, RANKED_CATEGORIES);
}

export async function memoryDashboard(now = new Date()): Promise<ModuleDashboard> {
	const [counts, prompts, recent, activity] = await Promise.all([
		countMemories(),
		countPrompts(),
		listMemories({}, { limit: RECENT_MEMORIES }),
		revisionsPerDay(now)
	]);
	return {
		tiles: [
			{
				id: 'memory',
				label: m.dashboard_memories(),
				href: '/memory',
				module: MEMORY_MODULE,
				value: counts.total,
				unit: 'count',
				detail: m.dashboard_memories_pinned_count({ count: counts.pinned }),
				trend: {
					label: m.dashboard_memories_edits(),
					days: latestDays(addDays(activity.owner, activity.agents), CHART_DAYS)
				}
			}
		],
		cards: [
			{
				id: 'memory',
				title: m.memory_module_title(),
				href: '/memory',
				blocks: [
					{
						kind: 'bars',
						id: 'categories',
						title: m.dashboard_memories_by_category(),
						bars: await categoryBars(counts.total),
						empty: m.dashboard_memories_empty()
					},
					{
						kind: 'stats',
						stats: [
							{
								id: 'pinned',
								label: m.dashboard_memories_pinned(),
								value: counts.pinned,
								unit: 'count'
							},
							{
								id: 'prompts',
								label: m.dashboard_prompts(),
								value: prompts,
								unit: 'count'
							}
						]
					}
				]
			}
		],
		activity,
		recent: recent.map((item) => ({
			id: item.id,
			label: item.title,
			href: `/memory/${item.id}`,
			external: false,
			module: MEMORY_MODULE,
			time: item.updatedAt
		}))
	};
}
