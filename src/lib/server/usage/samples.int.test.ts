import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '../db';
import { usageSample } from '../db/schema';
import {
	listUsageSamples,
	purgeUsageSamples,
	recordUsageSample,
	USAGE_SAMPLE_RETENTION_DAYS
} from './samples';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-22T10:00:00Z');

beforeEach(async () => {
	await getDb().delete(usageSample);
});

describe('usage samples', () => {
	it('keeps one measurement a day, the latest of the day', async () => {
		const morning = await recordUsageSample(NOW);
		expect(morning.day).toBe('2026-12-22');
		expect(morning.databaseBytes).toBeGreaterThan(0);

		await recordUsageSample(new Date(NOW.getTime() + 60 * 60 * 1000));
		expect(await listUsageSamples(30, NOW)).toHaveLength(1);
	});

	it('lists the days of the period, oldest first', async () => {
		await recordUsageSample(NOW);
		await recordUsageSample(new Date(NOW.getTime() - 2 * DAY_MS));
		await recordUsageSample(new Date(NOW.getTime() - 40 * DAY_MS));

		const samples = await listUsageSamples(30, NOW);
		expect(samples.map((sample) => sample.day)).toEqual(['2026-12-20', '2026-12-22']);
	});

	it('drops the measurements older than the retention', async () => {
		await recordUsageSample(NOW);
		await recordUsageSample(
			new Date(NOW.getTime() - (USAGE_SAMPLE_RETENTION_DAYS + 2) * DAY_MS)
		);

		expect(await purgeUsageSamples(NOW)).toBe(1);
		const left = await getDb().select({ day: usageSample.day }).from(usageSample);
		expect(left).toEqual([{ day: '2026-12-22' }]);
	});
});
