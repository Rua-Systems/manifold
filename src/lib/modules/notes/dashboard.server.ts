import { m } from '#lib/paraglide/messages.js';
import { getDb } from '#lib/server/db/index.ts';
import type { DashboardCard, DashboardShape, ModuleDashboard } from '#lib/types/dashboard.ts';
import {
	ACTIVITY_DAYS,
	addDays,
	CHART_DAYS,
	latestDays,
	splitActivity,
	startOfLastDays
} from '#lib/utils/days.ts';
import { and, count, desc, eq, gte, isNull, sql, type SQL } from 'drizzle-orm';
import type { MapGeometry } from './map/geometry';
import { NOTES_MODULE } from './notes.server';
import { mapFeature, note, noteRevision } from './schema.server';

const RECENT_NOTES = 5;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** The features the small map draws; the counts beside it cover all of them. */
const MAP_SHAPES = 300;
/** Two decimals of a degree are about a kilometre, plenty for a map a few centimetres wide. */
const MAP_DECIMALS = 2;

async function countNotes(where: SQL | undefined): Promise<number> {
	const [row] = await getDb().select({ value: count() }).from(note).where(where);
	return row.value;
}

/** Revisions written per day and by whom, a measure of how much the notes changed. */
async function revisionsPerDay(now: Date) {
	const day = sql<string>`to_char(${noteRevision.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
	const owner = sql<boolean>`${noteRevision.actorType} = 'owner'`;
	const rows = await getDb()
		.select({ day, owner, count: count() })
		.from(noteRevision)
		.where(gte(noteRevision.createdAt, startOfLastDays(ACTIVITY_DAYS, now)))
		.groupBy(day, owner);
	return splitActivity(rows, ACTIVITY_DAYS, now);
}

/** Longitude and latitude of a GeoJSON position, which may carry a height as well. */
function pair(position: number[]): [number, number] {
	return [position[0], position[1]];
}

function shapeOf(geometry: MapGeometry): DashboardShape {
	switch (geometry.type) {
		case 'Point':
			return { kind: 'point', positions: [pair(geometry.coordinates)] };
		case 'LineString':
			return { kind: 'line', positions: geometry.coordinates.map(pair) };
		case 'Polygon':
			// The outer ring says where the area is; holes would not show at this size.
			return { kind: 'polygon', positions: geometry.coordinates[0].map(pair) };
	}
}

/** Pins, lines and polygons of notes outside the trash, counted and drawn small. */
async function mapCard(): Promise<DashboardCard> {
	const outsideTrash = isNull(note.deletedAt);
	const [counts, features] = await Promise.all([
		getDb()
			.select({ kind: mapFeature.kind, count: count() })
			.from(mapFeature)
			.innerJoin(note, eq(note.id, mapFeature.noteId))
			.where(outsideTrash)
			.groupBy(mapFeature.kind),
		getDb()
			.select({
				geometry: sql<MapGeometry>`ST_AsGeoJSON(${mapFeature.geometry}, ${sql.raw(String(MAP_DECIMALS))})::json`
			})
			.from(mapFeature)
			.innerJoin(note, eq(note.id, mapFeature.noteId))
			.where(outsideTrash)
			.orderBy(desc(mapFeature.createdAt))
			.limit(MAP_SHAPES)
	]);
	const byKind = new Map(counts.map((row) => [row.kind, row.count]));
	return {
		id: 'map',
		title: m.map_title(),
		href: '/notes/map',
		blocks: [
			{
				kind: 'map',
				id: 'features',
				title: m.dashboard_map_title(),
				shapes: features.map((feature) => shapeOf(feature.geometry)),
				counts: [
					{ id: 'point', label: m.dashboard_map_pins(), value: byKind.get('point') ?? 0 },
					{ id: 'line', label: m.dashboard_map_lines(), value: byKind.get('line') ?? 0 },
					{
						id: 'polygon',
						label: m.dashboard_map_polygons(),
						value: byKind.get('polygon') ?? 0
					}
				],
				empty: m.dashboard_map_empty()
			}
		]
	};
}

export async function notesDashboard(now = new Date()): Promise<ModuleDashboard> {
	const [notes, editedThisWeek, activity, recent, map] = await Promise.all([
		countNotes(isNull(note.deletedAt)),
		countNotes(
			and(isNull(note.deletedAt), gte(note.updatedAt, new Date(now.getTime() - WEEK_MS)))
		),
		revisionsPerDay(now),
		getDb()
			.select({ id: note.id, title: note.title, updatedAt: note.updatedAt })
			.from(note)
			.where(isNull(note.deletedAt))
			.orderBy(desc(note.updatedAt))
			.limit(RECENT_NOTES),
		mapCard()
	]);
	return {
		tiles: [
			{
				id: 'notes',
				label: m.dashboard_notes(),
				href: '/notes',
				module: NOTES_MODULE,
				value: notes,
				unit: 'count',
				detail: m.dashboard_notes_week({ count: editedThisWeek }),
				trend: {
					label: m.dashboard_notes_edits(),
					days: latestDays(addDays(activity.owner, activity.agents), CHART_DAYS)
				}
			}
		],
		cards: [map],
		activity,
		recent: recent.map((item) => ({
			id: item.id,
			label: item.title || m.notes_untitled(),
			href: `/notes/${item.id}`,
			external: false,
			module: NOTES_MODULE,
			time: item.updatedAt
		}))
	};
}
