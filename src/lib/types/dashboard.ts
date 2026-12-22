import type { SidebarIcon } from '#lib/modules/types.ts';

// The dashboard is built from tiles and cards that modules and the core return as data, so the
// page draws every one the same way and a new module only adds a `dashboard` hook.

/** A number on a card; bytes are shown as a size. */
export interface DashboardStat {
	id: string;
	label: string;
	value: number;
	unit: 'count' | 'bytes';
}

/** One day of a daily series, `YYYY-MM-DD` in UTC. */
export interface DashboardDay {
	day: string;
	value: number;
}

export interface DashboardLink {
	id: string;
	label: string;
	href: string;
	external: boolean;
	icon?: SidebarIcon;
	/** The module the link belongs to, whose icon marks it in a list that mixes modules. */
	module?: string;
	/** Shown as how long ago, such as when a note last changed. */
	time?: Date;
	/** A short code beside the label, such as the action of an audit event. */
	code?: string;
}

/** A headline number in the row above the cards. */
export interface DashboardTile {
	id: string;
	label: string;
	/** The page the number sums up. */
	href: string;
	/** The module the number belongs to, whose icon marks the tile. */
	module?: string;
	value: number;
	unit: 'count' | 'bytes';
	/** A second fact under the number, already worded, such as "3 changed this week". */
	detail?: string;
	/** A daily series drawn small beside the number, named for readers who cannot see it. */
	trend?: { label: string; days: DashboardDay[] };
}

/** One line of a chart over days. */
export interface DashboardSeries {
	id: string;
	label: string;
	days: DashboardDay[];
}

/** One part of a whole, or one bar of a ranking. */
export interface DashboardPart {
	id: string;
	label: string;
	value: number;
	/** Drawn without a color of its own: what is left over, such as "other". */
	neutral?: boolean;
}

/** Something that wants the owner's attention, leading to where it is dealt with. */
export interface DashboardNotice {
	id: string;
	level: 'info' | 'warning' | 'error';
	text: string;
	href: string;
}

/** A map feature reduced to its outline: positions as longitude and latitude. */
export interface DashboardShape {
	kind: 'point' | 'line' | 'polygon';
	positions: [number, number][];
}

export type DashboardBlock =
	| { kind: 'stats'; stats: DashboardStat[] }
	| { kind: 'days'; id: string; title: string; days: DashboardDay[] }
	| {
			kind: 'links';
			id: string;
			title: string;
			links: DashboardLink[];
			empty: string;
			/** Tiles fill rows, for shortcuts; a list reads top to bottom. */
			layout?: 'list' | 'tiles';
	  }
	| {
			kind: 'series';
			id: string;
			title: string;
			unit: 'count' | 'bytes';
			series: DashboardSeries[];
			/** Shown in place of the chart while there are fewer than two days to draw. */
			empty: string;
	  }
	| { kind: 'heat'; id: string; title: string; days: DashboardDay[] }
	| {
			kind: 'parts';
			id: string;
			title: string;
			unit: 'count' | 'bytes';
			parts: DashboardPart[];
			empty: string;
	  }
	| { kind: 'bars'; id: string; title: string; bars: DashboardPart[]; empty: string }
	| { kind: 'meter'; id: string; label: string; value: number; total: number }
	| {
			kind: 'map';
			id: string;
			title: string;
			shapes: DashboardShape[];
			/** How many features there are of each kind, all of them, also those not drawn. */
			counts: DashboardPart[];
			empty: string;
	  }
	| { kind: 'notices'; id: string; title: string; notices: DashboardNotice[]; empty: string };

export interface DashboardCard {
	id: string;
	title: string;
	/** The page the card sums up, opened from its heading; a card across modules has none. */
	href?: string;
	blocks: DashboardBlock[];
}

/** Records written per day, by the owner and by API keys and tokens. */
export interface DashboardActivity {
	owner: DashboardDay[];
	agents: DashboardDay[];
}

/** What one module adds to the dashboard. Every part is optional. */
export interface ModuleDashboard {
	tiles?: DashboardTile[];
	cards?: DashboardCard[];
	/** Joins the activity of the other modules in the shared activity cards. */
	activity?: DashboardActivity;
	/** Joins the other modules' latest records in one list, newest first. */
	recent?: DashboardLink[];
	notices?: DashboardNotice[];
}

/** The running server, for the line under the page title. */
export interface DashboardServer {
	version: string;
	startedAt: Date;
	memoryBytes: number;
}

export interface Dashboard {
	generatedAt: Date;
	server: DashboardServer;
	tiles: DashboardTile[];
	cards: DashboardCard[];
}
