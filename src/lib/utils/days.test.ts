import { describe, expect, it } from 'vitest';
import { addDays, fillDays, lastDays, latestDays, splitActivity, startOfLastDays } from './days';

const NOW = new Date('2026-10-06T21:30:00Z');

describe('days', () => {
	it('lists the last days up to today in UTC, oldest first', () => {
		expect(lastDays(3, NOW)).toEqual(['2026-10-04', '2026-10-05', '2026-10-06']);
		expect(lastDays(2, new Date('2026-03-01T00:10:00Z'))).toEqual(['2026-02-28', '2026-03-01']);
	});

	it('fills the days without a count with zero', () => {
		expect(fillDays([{ day: '2026-10-05', count: 4 }], 3, NOW)).toEqual([
			{ day: '2026-10-04', value: 0 },
			{ day: '2026-10-05', value: 4 },
			{ day: '2026-10-06', value: 0 }
		]);
	});

	it('starts the query at midnight of the first day', () => {
		expect(startOfLastDays(7, NOW).toISOString()).toBe('2026-09-30T00:00:00.000Z');
	});

	it('tells the owner apart from keys and tokens, both over the same days', () => {
		const activity = splitActivity(
			[
				{ day: '2026-10-05', owner: true, count: 2 },
				{ day: '2026-10-06', owner: false, count: 5 }
			],
			2,
			NOW
		);
		expect(activity.owner).toEqual([
			{ day: '2026-10-05', value: 2 },
			{ day: '2026-10-06', value: 0 }
		]);
		expect(activity.agents).toEqual([
			{ day: '2026-10-05', value: 0 },
			{ day: '2026-10-06', value: 5 }
		]);
	});

	it('adds two series day by day and keeps the latest days', () => {
		const first = fillDays([{ day: '2026-10-05', count: 4 }], 3, NOW);
		const second = fillDays([{ day: '2026-10-05', count: 1 }], 3, NOW);
		const sum = addDays(first, second);
		expect(sum.map((day) => day.value)).toEqual([0, 5, 0]);
		expect(latestDays(sum, 2).map((day) => day.day)).toEqual(['2026-10-05', '2026-10-06']);
		expect(latestDays(sum, 9)).toHaveLength(3);
	});
});
