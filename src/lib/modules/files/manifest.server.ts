import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { measureRows } from '#lib/server/usage/measure.ts';
import { formatBytes } from '#lib/utils/format.ts';
import type { ServerModuleManifest } from '../types.server';
import { filesApiRoutes } from './api.server';
import { FILES_MODULE } from './constants';
import { filesDashboard } from './dashboard.server';
import { sourceLabel } from './labels';
import { searchFiles } from './library.server';
import { filesMcpTools } from './mcp.server';
import { fileEntry, fileFolder } from './schema.server';

export const filesServerManifest: ServerModuleManifest = {
	id: FILES_MODULE,
	fileReferences: [{ table: 'file_entry', column: 'file_id' }],
	api: filesApiRoutes,
	mcp: filesMcpTools,
	search: {
		type: 'file',
		scope: 'files:read',
		search: async (query, limit) => {
			const locale = getLocale();
			return (await searchFiles(query, limit)).map((item) => {
				let place: string = m.files_title();
				if (!item.inFiles) {
					place = sourceLabel(item.ownerModule);
				}
				return {
					type: 'file',
					id: item.id,
					title: item.name,
					snippet: `${formatBytes(item.sizeBytes, locale)} · ${place}`,
					href: `/files/view/${item.id}`,
					external: false,
					score: item.score
				};
			});
		}
	},
	// The files themselves are counted by the report's upload section, by module.
	usage: async () => {
		const [folders, entries] = await Promise.all([
			measureRows(fileFolder),
			measureRows(fileEntry)
		]);
		return [
			{ id: 'files.folders', label: m.usage_file_folders(), ...folders },
			{ id: 'files.entries', label: m.usage_file_entries(), ...entries }
		];
	},
	dashboard: (now) => filesDashboard(now)
};
