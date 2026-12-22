import type { ApiRoute } from '#lib/server/api/types.ts';
import type { FileReference } from '#lib/server/files/files.ts';
import type { ApiKeyIdentity } from '#lib/server/api-keys.ts';
import type { McpPrompt, McpTool } from '#lib/server/mcp/types.ts';
import type { HousekeepingTask } from '#lib/server/housekeeping.ts';
import type { ModuleDashboard } from '#lib/types/dashboard.ts';
import type { FileUse } from '#lib/types/files.ts';
import type { UsageItem } from '#lib/types/usage.ts';
import { getTableName } from 'drizzle-orm';
import { MODULES } from './registry';
import { dataSourcesServerManifest } from './datasources/manifest.server';
import { filesServerManifest } from './files/manifest.server';
import { memoryServerManifest } from './memory/manifest.server';
import { notesServerManifest } from './notes/manifest.server';
import { servicesServerManifest } from './services/manifest.server';
import { vaultServerManifest } from './vault/manifest.server';
import type { SidebarData } from './types';
import type { ServerModuleManifest } from './types.server';

/** The server half of every module in registry.ts, in any order; ids must match. */
export const SERVER_MODULES: readonly ServerModuleManifest[] = [
	servicesServerManifest,
	notesServerManifest,
	memoryServerManifest,
	filesServerManifest,
	dataSourcesServerManifest,
	vaultServerManifest
];

export async function loadSidebar(): Promise<SidebarData> {
	const entries = await Promise.all(
		SERVER_MODULES.filter((module) => module.sidebarGroup !== undefined).map(
			async (module) => [module.id, await module.sidebarGroup?.()] as const
		)
	);

	const data: SidebarData = {};
	for (const [id, group] of entries) {
		if (group !== undefined) {
			data[id] = group;
		}
	}
	return data;
}

export function fileReferences(): FileReference[] {
	return SERVER_MODULES.flatMap((module) => module.fileReferences ?? []);
}

/** Where every module shows these files, for the Files page. */
export async function moduleFileUses(fileIds: string[]): Promise<FileUse[]> {
	if (fileIds.length === 0) {
		return [];
	}
	const found = await Promise.all(
		SERVER_MODULES.map((module) => module.fileUses?.(fileIds) ?? Promise.resolve([]))
	);
	return found.flat();
}

export function moduleHousekeeping(): HousekeepingTask[] {
	return SERVER_MODULES.flatMap((module) => module.housekeeping ?? []);
}

export function moduleApiRoutes(): ApiRoute[] {
	return SERVER_MODULES.flatMap((module) => module.api ?? []);
}

export function moduleMcpTools(): McpTool[] {
	return SERVER_MODULES.flatMap((module) => module.mcp ?? []);
}

/** The MCP prompts every module offers this key, by the key's scopes and reach. */
export async function moduleMcpPrompts(key: ApiKeyIdentity): Promise<McpPrompt[]> {
	const lists = await Promise.all(
		SERVER_MODULES.map((module) => {
			if (module.mcpPrompts === undefined || !key.scopes.includes(module.mcpPrompts.scope)) {
				return Promise.resolve([]);
			}
			return module.mcpPrompts.list(key);
		})
	);
	return lists.flat();
}

/** What every module adds to the dashboard, in sidebar order. */
export async function moduleDashboards(now: Date): Promise<ModuleDashboard[]> {
	const byModule = new Map(
		await Promise.all(
			SERVER_MODULES.map(
				async (module) => [module.id, await module.dashboard?.(now)] as const
			)
		)
	);
	return MODULES.map((module) => byModule.get(module.id)).filter((entry) => entry !== undefined);
}

/** The modules that declare their tables, in sidebar order, with their tables' names. */
export function moduleTables(): { id: string; label: string; tables: string[] }[] {
	const byModule = new Map(SERVER_MODULES.map((module) => [module.id, module.tables]));
	return MODULES.flatMap((module) => {
		const tables = byModule.get(module.id);
		if (tables === undefined) {
			return [];
		}
		return [{ id: module.id, label: module.label(), tables: tables.map(getTableName) }];
	});
}

/** The usage of every module that reports one, by module id. */
export async function moduleUsage(): Promise<Map<string, UsageItem[]>> {
	const entries = await Promise.all(
		SERVER_MODULES.map(async (module) => {
			if (module.usage === undefined) {
				return null;
			}
			return [module.id, await module.usage()] as const;
		})
	);
	return new Map(entries.filter((entry) => entry !== null));
}
