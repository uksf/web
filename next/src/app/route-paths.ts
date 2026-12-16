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

export function samplePath(path: string): string {
    return path.replace(/:([A-Za-z]+)/g, (_, name: string) => `sample-${name.toLowerCase()}`);
}

export const deepLinks = [
    '/login?reset=sample-code', '/command/requests', '/units/orbat', '/recruitment/sample-id',
    '/application?steamid=1&discordid=2&validation=x&added=true', '/profile?steamid=1', '/modpack/releases?version=5.24.2',
    '/modpack/builds-dev?build=1&log=true&step=1&line=1', '/information/boards/sample-board?card=1',
    '/information/docs?folder=1&document=2', '/operations/aar?session=1', '/personnel/discharges?filter=x'
];
