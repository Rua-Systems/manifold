import { asc, gte, lt, sql } from 'drizzle-orm';
import { getDb } from '../db';
import { usageSample } from '../db/schema';
import { uploadDirectory } from '../files/storage';
import { diskSpace, measureDirectory } from './measure';

// The daily measurements behind the charts of how the stored data grew. Memory and processor time
// are left out: one reading a day says nothing about them.

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a measurement is kept: a little over a year, so a chart can compare with last year. */
export const USAGE_SAMPLE_RETENTION_DAYS = 400;

export interface UsageSampleView {
	day: string;
	databaseBytes: number;
	uploadBytes: number;
	diskUsedBytes: number | null;
	diskTotalBytes: number | null;
}

function dayOf(now: Date): string {
	return now.toISOString().slice(0, 10);
}

/** Measures now and keeps it as today's sample; a second run on the same day replaces the first. */
export async function recordUsageSample(now = new Date()): Promise<UsageSampleView> {
	const directory = uploadDirectory();
	const [[size], uploads, disk] = await Promise.all([
		getDb().execute<{ bytes: number }>(
			sql`select pg_database_size(current_database())::float8 as bytes`
		),
		measureDirectory(directory),
		diskSpace(directory)
	]);
	let diskUsedBytes: number | null = null;
	let diskTotalBytes: number | null = null;
	if (disk !== null) {
		diskUsedBytes = disk.total - disk.free;
		diskTotalBytes = disk.total;
	}
	const sample: UsageSampleView = {
		day: dayOf(now),
		databaseBytes: size.bytes,
		uploadBytes: uploads.bytes,
		diskUsedBytes,
		diskTotalBytes
	};
	await getDb()
		.insert(usageSample)
		.values(sample)
		.onConflictDoUpdate({
			target: usageSample.day,
			set: {
				databaseBytes: sample.databaseBytes,
				uploadBytes: sample.uploadBytes,
				diskUsedBytes: sample.diskUsedBytes,
				diskTotalBytes: sample.diskTotalBytes,
				updatedAt: now
			}
		});
	return sample;
}

/** The samples of the last `days` days, oldest first; days without one are simply missing. */
export async function listUsageSamples(days: number, now = new Date()): Promise<UsageSampleView[]> {
	const from = dayOf(new Date(now.getTime() - (days - 1) * DAY_MS));
	return getDb()
		.select({
			day: usageSample.day,
			databaseBytes: usageSample.databaseBytes,
			uploadBytes: usageSample.uploadBytes,
			diskUsedBytes: usageSample.diskUsedBytes,
			diskTotalBytes: usageSample.diskTotalBytes
		})
		.from(usageSample)
		.where(gte(usageSample.day, from))
		.orderBy(asc(usageSample.day));
}

/** Removes samples past the retention and reports how many there were. */
export async function purgeUsageSamples(now = new Date()): Promise<number> {
	const cutoff = dayOf(new Date(now.getTime() - USAGE_SAMPLE_RETENTION_DAYS * DAY_MS));
	const deleted = await getDb()
		.delete(usageSample)
		.where(lt(usageSample.day, cutoff))
		.returning({ day: usageSample.day });
	return deleted.length;
}
