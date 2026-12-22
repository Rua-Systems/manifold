import type { DashboardActivity, DashboardDay } from '#lib/types/dashboard.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The days modules count their activity over: eighteen whole weeks for the grid of days. */
export const ACTIVITY_DAYS = 126;
/** The days a chart over time shows. */
export const CHART_DAYS = 30;

/** The last `count` days up to and including today, oldest first, as `YYYY-MM-DD` in UTC. */
export function lastDays(count: number, now = new Date()): string[] {
	const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
	const days: string[] = [];
	for (let index = count - 1; index >= 0; index -= 1) {
		days.push(new Date(today - index * DAY_MS).toISOString().slice(0, 10));
	}
	return days;
}

/** A daily series over the last `count` days, with zero for every day that has no count. */
export function fillDays(
	counts: { day: string; count: number }[],
	count: number,
	now = new Date()
): DashboardDay[] {
	const byDay = new Map(counts.map((entry) => [entry.day, entry.count]));
	return lastDays(count, now).map((day) => ({ day, value: byDay.get(day) ?? 0 }));
}

/** The start of the first of the last `count` days, for the query that counts them. */
export function startOfLastDays(count: number, now = new Date()): Date {
	return new Date(`${lastDays(count, now)[0]}T00:00:00Z`);
}

/**
 * Daily counts told apart by who wrote: the owner, or anything else, which is API keys and tokens.
 * Both series cover the last `count` days.
 */
export function splitActivity(
	rows: { day: string; owner: boolean; count: number }[],
	count: number,
	now = new Date()
): DashboardActivity {
	return {
		owner: fillDays(
			rows.filter((row) => row.owner),
			count,
			now
		),
		agents: fillDays(
			rows.filter((row) => !row.owner),
			count,
			now
		)
	};
}

/** Two series over the same days, added day by day. */
export function addDays(first: DashboardDay[], second: DashboardDay[]): DashboardDay[] {
	return first.map((entry, index) => ({
		day: entry.day,
		value: entry.value + (second[index]?.value ?? 0)
	}));
}

/** The most recent `count` days of a series. */
export function latestDays(days: DashboardDay[], count: number): DashboardDay[] {
	return days.slice(Math.max(days.length - count, 0));
}
