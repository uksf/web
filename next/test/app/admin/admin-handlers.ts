import type { RequestHandler } from 'msw';
import { route, type Recorder } from './admin-mocks';
import { auditRows, basicRows, discordRows, errorRows, paged } from './log-fixtures';
import { activeAccounts, channelItems, entries, infrastructure, runs, tree, variableItems } from './page-fixtures';
import { resourceRuns, resourcesLive } from './resource-fixtures';

export type AdminData = { runs?: unknown[]; current?: unknown; gameServers?: unknown; live?: unknown; basic?: unknown[]; basicTotal?: number };

export function adminHandlers(recorder: Recorder, data: AdminData = {}): RequestHandler[] {
    return [
        route(recorder, 'get', '/logging/audit', paged(auditRows, 1482)),
        route(recorder, 'get', '/logging/error', paged(errorRows)),
        route(recorder, 'get', '/logging/basic', paged(data.basic ?? basicRows, data.basicTotal ?? 9316)),
        route(recorder, 'get', '/logging/discord', paged(discordRows, 311)),
        route(recorder, 'get', '/variables', variableItems),
        route(recorder, 'post', '/variables/:key', (_, params) => variableItems.find(item => item.key === params.key) ?? null),
        route(recorder, 'get', '/accounts/active', activeAccounts),
        route(recorder, 'get', '/servers/infrastructure/isUpdating', false),
        route(recorder, 'get', '/servers/infrastructure/latest', infrastructure.latest),
        route(recorder, 'get', '/servers/infrastructure/current', data.current ?? infrastructure.current),
        route(recorder, 'get', '/servers/infrastructure/installed', infrastructure.installed),
        route(recorder, 'get', '/gameservers', data.gameServers ?? infrastructure.servers),
        route(recorder, 'get', '/backups/entries', entries),
        route(recorder, 'get', '/backups/runs', data.runs ?? runs),
        route(recorder, 'get', '/backups/tree', request => tree[new URL(request.url).searchParams.get('path') ?? ''] ?? []),
        route(recorder, 'get', '/discord/channelContents', channelItems),
        route(recorder, 'get', '/resources/live', data.live ?? resourcesLive),
        route(recorder, 'get', '/resources/runs', resourceRuns)
    ];
}
