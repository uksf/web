import { redirects } from '../../src/app/route-paths';
import { registeredPaths } from '../route-inventory';

const samples: [string, string][] = [
    ['/profile/:id', '/profile/member-2'],
    ['/recruitment/:id', '/recruitment/tom'],
    ['/units/:id', '/units/air-troop'],
    ['/personnel/discharges/:filter', '/personnel/discharges/Hollins'],
    ['/information/boards/:boardId', '/information/boards/unit-tasks'],
    ['/operations/campaigns/:campaignId/intel/:intelId', '/operations/campaigns/c-kestrel/intel/i-area'],
    ['/operations/campaigns/:campaignId/intel/:intelId/edit', '/operations/campaigns/c-kestrel/intel/i-area/edit'],
    ['/operations/campaigns/:campaignId/operations/:operationId/intel/:intelId', '/operations/campaigns/c-kestrel/operations/o-iron/intel/i-conops'],
    ['/operations/campaigns/:campaignId/operations/:operationId/intel/:intelId/edit', '/operations/campaigns/c-kestrel/operations/o-iron/intel/i-conops/edit'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId/intel/:intelId', '/operations/campaigns/c-kestrel/operations/o-iron/missions/m-iw3/intel/i-anvil'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId/intel/:intelId/edit', '/operations/campaigns/c-kestrel/operations/o-iron/missions/m-iw3/intel/i-anvil/edit']
];

const params: [string, string][] = [
    [':campaignId', 'c-kestrel'],
    [':operationId', 'o-iron'],
    [':missionId', 'm-iw3'],
    [':intelId', 'i-anvil']
];

const textOf: [string, string][] = [
    ['/home', 'kr_iron_wake_3'],
    ['/login', 'Sign in'],
    ['/application', 'Thanks for your interest'],
    ['/profile', 'James Hartley'],
    ['/profile/:id', 'Sam Whitlock'],
    ['/recruitment', 'Liam Doyle'],
    ['/recruitment/:id', 'Tom Mercer'],
    ['/information', 'Casualty care SOP'],
    ['/information/about', 'British special forces'],
    ['/information/boards', 'Unit Tasks'],
    ['/information/boards/:boardId', 'Unit Tasks'],
    ['/information/docs', 'Basic Training'],
    ['/units/orbat', 'UKSF'],
    ['/units/auxiliary', 'Command Staff'],
    ['/units/secondary', 'UKSF'],
    ['/units/:id', 'Air Troop'],
    ['/command/requests', 'Pte.Ellingham.O'],
    ['/command/requests/history', 'Pte.Kowalski.J'],
    ['/command/members', 'Abernethy'],
    ['/command/units', 'Air Troop'],
    ['/command/ranks', 'Sergeant'],
    ['/command/roles', 'Rifleman'],
    ['/command/training', 'Phase 1'],
    ['/admin/audit', 'Game server stopped'],
    ['/admin/errors', 'Server is not running'],
    ['/admin/logs', 'INFO'],
    ['/admin/discord', 'Joined (No connected account)'],
    ['/admin/tools', 'impersonate'],
    ['/admin/variables', 'BUILD_EXAMPLE'],
    ['/admin/servers', 'Arma version'],
    ['/admin/backups', 'uksf-backup'],
    ['/admin/resources', 'Managed servers'],
    ['/admin/channels', 'Lobby'],
    ['/admin/lifecycle', 'kr_iron_wake_2'],
    ['/operations/servers', 'Main'],
    ['/operations/npcs', 'Dmitri'],
    ['/operations/missions', 'kr_iron_wake'],
    ['/operations/aar', 'OCAP after-action replays'],
    ['/operations/campaigns', 'Kestrel Ridge'],
    ['/operations/campaigns/new', 'New campaign'],
    ['/operations/campaigns/:campaignId', 'Kestrel Ridge'],
    ['/operations/campaigns/:campaignId/edit', 'Editing campaign'],
    ['/operations/campaigns/:campaignId/operations/new', 'New operation'],
    ['/operations/campaigns/:campaignId/operations/:operationId', 'Iron Wake'],
    ['/operations/campaigns/:campaignId/operations/:operationId/edit', 'Editing operation'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/new', 'New mission'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId', 'Iron Wake 3'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId/edit', 'Editing mission'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId/warno', 'WARNO'],
    ['/operations/campaigns/:campaignId/intel/new', 'Kestrel Ridge'],
    ['/operations/campaigns/:campaignId/intel/:intelId', 'Area study'],
    ['/operations/campaigns/:campaignId/intel/:intelId/edit', 'Save'],
    ['/operations/campaigns/:campaignId/operations/:operationId/intel/new', 'Kestrel Ridge'],
    ['/operations/campaigns/:campaignId/operations/:operationId/intel/:intelId', 'concept of operations'],
    ['/operations/campaigns/:campaignId/operations/:operationId/intel/:intelId/edit', 'Save'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId/intel/new', 'Kestrel Ridge'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId/intel/:intelId', 'Objective Anvil'],
    ['/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId/intel/:intelId/edit', 'Save'],
    ['/personnel/loas', 'Pte.Dunmore.W'],
    ['/personnel/discharges', 'Hollins.B'],
    ['/personnel/discharges/:filter', 'Hollins.B'],
    ['/personnel/roster', 'Hartley, James'],
    ['/modpack/guide', 'Install Arma3Sync'],
    ['/modpack/releases', '5.24.3'],
    ['/modpack/builds-dev', 'feat(air): Typhoon damage model'],
    ['/modpack/builds-rc', '5.24.3'],
    ['/modpack/workshop', 'Kidal Terrain']
];

export type SweepRoute = { pattern: string; path: string; expectPath: string; text: string; role: 'guest' | 'admin' };

const markers = new Map(textOf);

function samplePath(pattern: string): string {
    const exact = samples.find(([from]) => from === pattern);
    if (exact) return exact[1];
    return params.reduce((path, [token, value]) => path.replaceAll(token, value), pattern);
}

function redirectTarget(path: string): string {
    const next = redirects.find(([from]) => from === path)?.[1];
    return next ? redirectTarget(next) : path;
}

export function sweepRoutes(): SweepRoute[] {
    const pages = registeredPaths().map(pattern => ({ pattern, target: pattern }));
    const moved = redirects.map(([from]) => ({ pattern: from, target: redirectTarget(from) }));
    return [...pages, ...moved].map(({ pattern, target }) => ({
        pattern,
        path: samplePath(pattern),
        expectPath: samplePath(target),
        text: markers.get(target) ?? '',
        role: target === '/login' || target === '/application' ? 'guest' : 'admin'
    }));
}
