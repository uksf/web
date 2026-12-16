export const workingPaths = ['/home', '/login'] as const;

export type Section = 'Home' | 'Sign in' | 'Application' | 'Profile' | 'Admin' | 'Recruitment' | 'Information' | 'Units' | 'Command' | 'Operations' | 'Personnel' | 'Modpack';

export const redirects: [string, string][] = [
    ['/', '/home'],
    ['/about', '/information/about'],
    ['/policy', '/information'],
    ['/rules', '/information'],
    ['/information/rules', '/information'],
    ['/information/policy', '/information'],
    ['/admin', '/admin/audit'],
    ['/admin/launcher', '/admin'],
    ['/units', '/units/orbat'],
    ['/units/roster', '/personnel/roster'],
    ['/command', '/command/requests'],
    ['/operations', '/operations/campaigns'],
    ...['activity', 'orders', 'reports', 'opords', 'opreps'].map(path => [`/operations/${path}`, '/operations/aar'] as [string, string]),
    ['/personnel', '/personnel/loas'],
    ['/personnel/activity', '/personnel'],
    ['/modpack', '/modpack/guide']
];

const campaign = '/operations/campaigns/:campaignId';
const operation = `${campaign}/operations/:operationId`;
const mission = `${operation}/missions/:missionId`;
const intel = (base: string) => [`${base}/intel/new`, `${base}/intel/:intelId`, `${base}/intel/:intelId/edit`];

export const pages: [string, Section][] = [
    ['/application', 'Application'],
    ['/profile', 'Profile'], ['/profile/:id', 'Profile'],
    ...['logs', 'errors', 'audit', 'discord', 'tools', 'variables', 'servers', 'backups', 'resources', 'channels'].map(path => [`/admin/${path}`, 'Admin'] as [string, Section]),
    ['/recruitment', 'Recruitment'], ['/recruitment/:id', 'Recruitment'],
    ['/information', 'Information'], ['/information/about', 'Information'], ['/information/boards', 'Information'], ['/information/boards/:boardId', 'Information'], ['/information/docs', 'Information'],
    ['/units/orbat', 'Units'], ['/units/auxiliary', 'Units'], ['/units/secondary', 'Units'], ['/units/:id', 'Units'],
    ...['requests', 'requests/history', 'members', 'units', 'ranks', 'roles', 'training'].map(path => [`/command/${path}`, 'Command'] as [string, Section]),
    ...['servers', 'missions', 'npcs', 'campaigns', 'campaigns/new', 'aar'].map(path => [`/operations/${path}`, 'Operations'] as [string, Section]),
    ...[
        campaign, `${campaign}/edit`, ...intel(campaign), `${campaign}/operations/new`,
        operation, `${operation}/edit`, ...intel(operation), `${operation}/missions/new`,
        mission, `${mission}/edit`, ...intel(mission), `${mission}/warno`
    ].map(path => [path, 'Operations'] as [string, Section]),
    ['/personnel/loas', 'Personnel'], ['/personnel/discharges', 'Personnel'], ['/personnel/discharges/:filter', 'Personnel'], ['/personnel/roster', 'Personnel'],
    ...['guide', 'releases', 'builds-dev', 'builds-rc', 'workshop'].map(path => [`/modpack/${path}`, 'Modpack'] as [string, Section])
];

export function samplePath(path: string): string {
    return path.replace(/:([A-Za-z]+)/g, (_, name: string) => `sample-${name.toLowerCase()}`);
}

export function everyPath(): string[] {
    return [...workingPaths, ...pages.map(([path]) => path), ...redirects.map(([path]) => path)].map(samplePath);
}

export const deepLinks = ['/login?reset=sample-code', '/command/requests', '/units/orbat', '/recruitment/sample-id', '/application?steamid=1&discordid=2&validation=x&added=true', '/profile?steamid=1', '/modpack/releases?version=5.24.2', '/modpack/builds-dev?build=1&log=true&step=1&line=1', '/information/boards/sample-board?card=1', '/information/docs?folder=1&document=2', '/operations/aar?session=1', '/personnel/discharges?filter=x'];
