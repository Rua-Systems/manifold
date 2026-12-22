import { createDataSource } from '#lib/modules/datasources/datasources.server.ts';
import { dataSource } from '#lib/modules/datasources/schema.server.ts';
import { fileEntry, fileFolder } from '#lib/modules/files/schema.server.ts';
import { memory } from '#lib/modules/memory/schema.server.ts';
import { KEY_EXPIRY_WARNING_DAYS } from '#lib/constants.ts';
import { addFeature } from '#lib/modules/notes/map/features.server.ts';
import { createNote, trashNote } from '#lib/modules/notes/notes.server.ts';
import { note } from '#lib/modules/notes/schema.server.ts';
import { createNoteToken } from '#lib/modules/notes/tokens.server.ts';
import { service } from '#lib/modules/services/schema.server.ts';
import { createService } from '#lib/modules/services/services.server.ts';
import type {
	Dashboard,
	DashboardBlock,
	DashboardCard,
	DashboardStat,
	DashboardTile
} from '#lib/types/dashboard.ts';
import { ACTIVITY_DAYS, CHART_DAYS } from '#lib/utils/days.ts';
import { beforeEach, describe, expect, it } from 'vitest';
import { ownerActor, SYSTEM_ACTOR } from './actor';
import { createApiKey, revokeApiKey } from './api-keys';
import { purgeAuditEvents, recordAudit } from './audit';
import { loadDashboard } from './dashboard';
import { getDb } from './db';
import { apiKey, file, usageSample } from './db/schema';
import { recordUsageSample } from './usage/samples';

const OWNER = ownerActor('owner-1');
const DAY_MS = 24 * 60 * 60 * 1000;

function card(cards: DashboardCard[], id: string): DashboardCard {
	const found = cards.find((item) => item.id === id);
	if (found === undefined) {
		throw new Error(`No card ${id}.`);
	}
	return found;
}

function tile(dashboard: Dashboard, id: string): DashboardTile {
	const found = dashboard.tiles.find((item) => item.id === id);
	if (found === undefined) {
		throw new Error(`No tile ${id}.`);
	}
	return found;
}

function block<K extends DashboardBlock['kind']>(
	from: DashboardCard,
	kind: K
): Extract<DashboardBlock, { kind: K }> {
	const found = from.blocks.find((item) => item.kind === kind);
	if (found === undefined) {
		throw new Error(`No ${kind} block on ${from.id}.`);
	}
	return found as Extract<DashboardBlock, { kind: K }>;
}

function stat(from: DashboardCard, id: string): DashboardStat | undefined {
	return block(from, 'stats').stats.find((item) => item.id === id);
}

beforeEach(async () => {
	// Other suites share this database, and the charts count what they left behind.
	await getDb().delete(note);
	await getDb().delete(memory);
	await getDb().delete(fileEntry);
	await getDb().delete(fileFolder);
	// The uploads themselves: the latest of them are among the recently changed records.
	await getDb().delete(file);
	await getDb().delete(service);
	await getDb().delete(apiKey);
	await getDb().delete(dataSource);
	await getDb().delete(usageSample);
	await purgeAuditEvents(new Date(Date.now() + 60_000), 0);
});

describe('dashboard', () => {
	it('opens with the tiles, then the charts, the modules, recent changes and access', async () => {
		const dashboard = await loadDashboard();
		expect(dashboard.tiles.map((item) => item.id)).toEqual([
			'services',
			'notes',
			'memory',
			'files',
			'access'
		]);
		expect(dashboard.cards.map((item) => item.id)).toEqual([
			'activity',
			'heat',
			'storage',
			'services',
			'map',
			'memory',
			'files',
			'recent',
			'access'
		]);
		expect(dashboard.cards.map((item) => item.id)).not.toContain('vault');
		expect(dashboard.server.version).toMatch(/^\d+\.\d+\.\d+/);
		expect(dashboard.server.memoryBytes).toBeGreaterThan(0);
	});

	it('counts notes, draws their revisions by day and places the map features', async () => {
		const kept = await createNote({ title: 'Kept' }, OWNER);
		const trashed = await createNote({ title: 'Trashed' }, OWNER);
		await addFeature(kept.id, { type: 'Point', coordinates: [28.97, 41.0] });
		await addFeature(kept.id, { type: 'Point', coordinates: [29.0, 41.1] });
		await addFeature(trashed.id, { type: 'Point', coordinates: [29.1, 41.2] });
		await trashNote(trashed.id);

		const now = new Date();
		const today = now.toISOString().slice(0, 10);
		const dashboard = await loadDashboard(now);

		const notes = tile(dashboard, 'notes');
		expect(notes.value).toBe(1);
		expect(notes.trend?.days).toHaveLength(CHART_DAYS);
		expect(notes.trend?.days.at(-1)).toEqual({ day: today, value: 2 });

		const [owner, agents] = block(card(dashboard.cards, 'activity'), 'series').series;
		expect(owner.id).toBe('owner');
		expect(owner.days).toHaveLength(CHART_DAYS);
		expect(owner.days.at(-1)).toEqual({ day: today, value: 2 });
		expect(agents.days.at(-1)).toEqual({ day: today, value: 0 });

		const heat = block(card(dashboard.cards, 'heat'), 'heat');
		expect(heat.days).toHaveLength(ACTIVITY_DAYS);
		expect(heat.days.at(-1)).toEqual({ day: today, value: 2 });

		const map = block(card(dashboard.cards, 'map'), 'map');
		expect(map.counts.map((count) => [count.id, count.value])).toEqual([
			['point', 2],
			['line', 0],
			['polygon', 0]
		]);
		expect(map.shapes).toEqual([
			{ kind: 'point', positions: [[29.0, 41.1]] },
			{ kind: 'point', positions: [[28.97, 41.0]] }
		]);

		const recent = block(card(dashboard.cards, 'recent'), 'links').links;
		expect(recent.map((link) => [link.label, link.module])).toEqual([['Kept', 'notes']]);
	});

	it('lists services as shortcut tiles with their addresses', async () => {
		await createService({ alias: 'Grafana', url: 'https://grafana.example.com' });
		const dashboard = await loadDashboard();
		expect(tile(dashboard, 'services').value).toBe(1);
		const shortcuts = block(card(dashboard.cards, 'services'), 'links');
		expect(shortcuts.layout).toBe('tiles');
		expect(shortcuts.links).toEqual([
			expect.objectContaining({
				label: 'Grafana',
				href: 'https://grafana.example.com',
				external: true
			})
		]);
	});

	it('counts working keys and tokens and failed sign ins per day', async () => {
		await createApiKey({ name: 'Working', scopes: ['notes:read'], expiresAt: null });
		const revoked = await createApiKey({
			name: 'Revoked',
			scopes: ['notes:read'],
			expiresAt: null
		});
		await revokeApiKey(revoked.view.id);
		const shared = await createNote({ title: 'Shared' }, OWNER);
		await createNoteToken({
			noteId: shared.id,
			name: 'Reader',
			access: 'read',
			expiresAt: new Date(Date.now() + 60 * 60 * 1000)
		});
		for (let index = 0; index < 3; index += 1) {
			await recordAudit({ actor: SYSTEM_ACTOR, action: 'auth.sign_in_failed' });
		}

		const dashboard = await loadDashboard(new Date(Date.now() + 1000));
		const access = card(dashboard.cards, 'access');
		expect(stat(access, 'api_keys')?.value).toBe(1);
		expect(stat(access, 'note_tokens')?.value).toBe(1);

		const failures = block(access, 'days');
		expect(failures.days).toHaveLength(7);
		expect(failures.days.at(-1)?.value).toBe(3);
		expect(block(access, 'notices').notices).toEqual([]);
	});

	it('calls for attention when a key is about to end or a data source fails its test', async () => {
		const now = new Date();
		await createApiKey({
			name: 'Ending',
			scopes: ['notes:read'],
			expiresAt: new Date(now.getTime() + (KEY_EXPIRY_WARNING_DAYS - 1) * DAY_MS)
		});
		await createApiKey({
			name: 'Later',
			scopes: ['notes:read'],
			expiresAt: new Date(now.getTime() + (KEY_EXPIRY_WARNING_DAYS + 5) * DAY_MS)
		});
		const source = await createDataSource({
			name: 'Reports',
			type: 'postgresql',
			settings: {
				host: 'db.example.com',
				port: 5432,
				database: 'reports',
				username: 'reader'
			},
			secrets: { password: 'not-a-real-password' }
		});
		await getDb().update(dataSource).set({ testOk: false });

		const notices = block(card((await loadDashboard(now)).cards, 'access'), 'notices').notices;
		expect(notices.map((notice) => [notice.id, notice.level, notice.href])).toEqual([
			['api_keys_expiring', 'warning', '/settings/api-keys'],
			['data_sources_failing', 'error', '/data-sources']
		]);
		// A count only: the dashboard names no data source.
		expect(notices[1].text).not.toContain(source.name);
	});

	it('splits what is stored and draws its history from the daily measurements', async () => {
		const now = new Date();
		const first = await loadDashboard(now);
		const storage = card(first.cards, 'storage');
		const parts = block(storage, 'parts').parts;
		expect(parts.map((part) => part.id)).toEqual(['notes', 'memory', 'uploads', 'other']);
		expect(parts.at(-1)?.neutral).toBe(true);
		expect(parts.reduce((sum, part) => sum + part.value, 0)).toBeGreaterThan(0);
		expect(block(storage, 'series').series[0].days).toEqual([]);

		await recordUsageSample(new Date(now.getTime() - DAY_MS));
		const today = await recordUsageSample(now);
		const history = block(card((await loadDashboard(now)).cards, 'storage'), 'series');
		expect(history.unit).toBe('bytes');
		expect(history.series[0].days).toHaveLength(2);
		expect(history.series[0].days.at(-1)).toEqual({
			day: now.toISOString().slice(0, 10),
			value: today.databaseBytes + today.uploadBytes
		});
	});
});
