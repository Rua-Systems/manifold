import { requireUser } from '#lib/server/guard.ts';
import { usageReport } from '#lib/server/usage/report.ts';
import { listUsageSamples } from '#lib/server/usage/samples.ts';
import type { PageServerLoad } from './$types';

/** How far back the chart of the daily measurements reaches. */
const HISTORY_DAYS = 180;

export const load: PageServerLoad = async ({ locals }) => {
	requireUser(locals);
	const [report, samples] = await Promise.all([usageReport(), listUsageSamples(HISTORY_DAYS)]);
	return {
		report,
		historyDays: HISTORY_DAYS,
		history: samples.map((sample) => ({
			day: sample.day,
			value: sample.databaseBytes + sample.uploadBytes
		}))
	};
};
