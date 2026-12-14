export const now = new Date('2026-10-27T14:20:00Z');

const notes = [
    ['Added', ['Buildings - Breakable windows on remaining CUP and A2 buildings', 'Medical - Tourniquet timer shown on the casualty card']],
    ['Changed', ['Persistence - Mission vehicles only saved once someone moves them', 'Persistence - Less stutter while saving', 'Typhoon - Proper flight physics, real wheels and brakes', 'Typhoon - HUD matches HMD, changed to knots and feet', 'Typhoon - New textures']],
    ['Fixed', ['ACE - Arsenal error when filling the left panel', 'ACE - Dragging dropped when started with weapon holstered', 'Apache - HUD rocket cross', 'Crashes - Titan Compact and a handful of vehicles crashing the game', 'F-35 - Reheat thrust tied to FPS', 'Factions - AUG, Spetsnaz, EUG and CDF units spawning with broken loadouts', "General - Big clean-up of other mods' broken configs, far fewer errors and popups", 'Persistence - Duplicated objects, spare parts and wandering attachments on reload', 'Persistence - Saves lost when the server stops or restarts', 'Static MGs - Phantom empty second seat', 'Stats - Last stats of the mission lost at end and restart', 'Vehicles - Hundreds of dead animations on mod vehicles, gauges, gear and muzzle flashes', 'Weapons - ASRAAM and AIM-9L seekers', 'Weapons - CRV7 PG porpoising off the rail']],
    ['Updated', ['BackpackOnChest - Redux', 'EW Drone Jammer', 'MCC - Core']]
] as const;

export const changelog = notes.map(([heading, items]) => `#### ${heading}\n${items.map(item => `- ${item}`).join('\n')}`).join('\n\n');

const releaseDates: [string, string][] = [
    ['5.24.3', '2026-10-27T09:00:00Z'], ['5.24.2', '2026-10-24T18:00:00Z'], ['5.24.1', '2026-10-17T18:00:00Z'], ['5.24.0', '2026-10-10T18:00:00Z'],
    ['5.23.15', '2026-09-26T18:00:00Z'], ['5.23.14', '2026-09-19T18:00:00Z'], ['5.23.13', '2026-09-12T18:00:00Z'], ['5.23.12', '2026-09-05T18:00:00Z'],
    ['5.23.11', '2026-08-29T18:00:00Z'], ['5.23.10', '2026-08-22T18:00:00Z'], ['5.23.9', '2026-08-15T18:00:00Z'], ['5.23.8', '2026-08-08T18:00:00Z'],
    ['5.23.7', '2026-08-01T18:00:00Z'], ['5.23.6', '2026-07-25T18:00:00Z']
];

export type ReleaseFixture = { id: string; timestamp: string; version: string; description: string; changelog: string; isDraft: boolean; creatorId: string };

export const releases = (draft = true): ReleaseFixture[] => releaseDates.map(([version, timestamp], index) => ({
    id: `release-${version}`, timestamp, version, description: '', changelog, isDraft: draft && index === 0, creatorId: 'admin-1'
})).filter((release, index) => draft || index > 0);

export const gameData = [{ id: 'gd-1', modpackVersion: '5.24.2', gameVersion: '2.20', status: 'Complete', hasConfig: true, hasCbaSettings: true, hasCbaSettingsReference: false, completedAt: '2026-10-24T19:00:00Z' }];

type Result = 0 | 1 | 2 | 3 | 4 | 5;
const devRows: [number, Result | 'running', string, string][] = [
    [964, 'running', 'feat(air): Typhoon damage model', '2026-10-27T14:02:00Z'],
    [963, 1, 'feat(persistence): save mission vehicles only after a player moves them', '2026-10-26T20:14:00Z'],
    [962, 1, 'feat(medical): tourniquet timer on the casualty card', '2026-10-26T18:40:00Z'],
    [961, 2, 'fix(typhoon): HUD units match the HMD', '2026-10-26T17:02:00Z'],
    [960, 1, 'fix(ace): arsenal error when filling the left panel', '2026-10-25T21:30:00Z'],
    [959, 3, 'fix(statics): remove the phantom second seat', '2026-10-25T19:11:00Z'],
    [958, 4, 'chore: update CUP Terrains keys', '2026-10-24T21:05:00Z'],
    [957, 1, 'fix(stats): keep the last stats at mission end', '2026-10-24T19:47:00Z'],
    [956, 1, 'feat(buildings): breakable windows on A2 buildings', '2026-10-23T17:22:00Z'],
    [955, 2, 'fix(weapons): CRV7 PG porpoising off the rail', '2026-10-23T15:58:00Z']
];

const stepNames: [string, number][] = [['Prep', 4], ['Clean folders', 11], ['Sources', 58], ['Build ACE', 9], ['Build ACRE', 14], ['Build Air', 14], ['Build UKSF', 6], ['Patches', 22], ['Signatures', 3], ['Deploy', 41], ['Keys', 8], ['CBA Settings', 5], ['Build Repo', 2]];

export const logLines: [string, string][] = [
    ['Starting: Build UKSF', '#5aa0f0'], ['', 'inherit'], ['Setup', '#5aa0f0'], ['Retrieved python path', 'inherit'], ['', 'inherit'], ['Process', '#5aa0f0'], ['Running build for UKSF', 'inherit'], ['', 'inherit'],
    ['Setting extension version...', '#5aa0f0'], ["Set extension version to '5.24.3'", 'inherit'], ['Set extension version', '#6fb87a'], ['', 'inherit'],
    ['Building Rust extension...', '#5aa0f0'], ['    Finished `release` profile [optimized] target(s) in 9.67s', 'inherit'], ['Rust extension built', '#6fb87a'], ['', 'inherit'],
    ['Running hemtt release...', '#5aa0f0'], ['  INFO Config loaded for UKSF 5.24.3', 'inherit'], ['  WARN pbo_prefix_missing: addons/uksf_ui has no $PBOPREFIX$, using default', '#e8913a'], ['  INFO Building 214 PBOs', 'inherit'],
    ...['air', 'ai', 'common', 'curator', 'equipment', 'factions', 'gear', 'init', 'medical', 'missions', 'persistence', 'radios', 'statics', 'ui', 'vehicles', 'weapons'].map((name): [string, string] => [`  INFO Built uksf_${name}.pbo`, 'inherit'])
];

const add = (iso: string, seconds: number) => new Date(new Date(iso).getTime() + seconds * 1000).toISOString();

function steps(start: string, result: Result | 'running', stopAt = 6) {
    let at = start;
    return stepNames.map(([name, seconds], index) => {
        const stepStart = at;
        at = add(at, seconds);
        const running = result === 'running' && index === stopAt;
        const done = result === 'running' ? index < stopAt : index <= stopAt || result === 1 || result === 4;
        const stepResult: Result = !done ? 0 : index === stopAt && (result === 2 || result === 3) ? result : result === 4 && index === 11 ? 4 : 1;
        return { index, name, startTime: running || done ? stepStart : '0001-01-01T00:00:00Z', endTime: done ? at : '0001-01-01T00:00:00Z', running, finished: done, buildResult: stepResult, logs: running || done ? logLines.map(([text, colour]) => ({ text, colour })) : [] };
    });
}

export function devBuild(number: number, result: Result | 'running', message: string, startTime: string, environment = 2, version = '5.24.3') {
    const running = result === 'running';
    const allSteps = steps(startTime, result);
    return {
        id: `build-${number}`, version, buildNumber: number, environment,
        commit: { after: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678', before: '0000000000000000000000000000000000000000', baseBranch: 'main', branch: 'refs/heads/main', message },
        running, finished: !running, startTime, endTime: running ? '0001-01-01T00:00:00Z' : add(startTime, 197), buildResult: running ? 0 : result, builderId: 'admin-1', isRebuild: false, hasSteps: true,
        steps: allSteps
    };
}

export const devBuilds = () => devRows.map(([number, result, message, start]) => devBuild(number, result, message, start));

export const rcBuilds = () => [
    { ...devBuild(2, 'running', 'Typhoon HUD fix', '2026-10-27T13:40:00Z', 1, '5.24.3'), commit: { after: 'b1b2c3d4e5f60718293a4b5c6d7e8f9012345678', before: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678', baseBranch: 'release', branch: 'refs/heads/release', message: 'Typhoon HUD fix\nPersistence save throttling' } },
    devBuild(1, 2, 'Release candidate 1', '2026-10-26T10:00:00Z', 1, '5.24.3'),
    { ...devBuild(3, 1, 'Release 5.24.2', '2026-10-24T17:00:00Z', 0, '5.24.2'), id: 'release-build-5.24.2' },
    devBuild(1, 1, 'Release candidate 1', '2026-10-23T10:00:00Z', 1, '5.24.2')
].map((build, index) => ({ ...build, id: `${build.id}-rc${index}` }));

export const summary = <T extends { steps: unknown[] }>(build: T) => ({ ...build, steps: [] as unknown[] });

type ModStatus = 'Installed' | 'InstalledPendingRelease' | 'Updating' | 'Error' | 'InterventionRequired' | 'Uninstalled';
const mod = (steamId: string, name: string, status: ModStatus, extra: Record<string, unknown> = {}) => ({
    id: `mod-${steamId}`, steamId, name, status, statusMessage: '', errorMessage: '', lastUpdatedLocally: '2026-10-01T10:00:00Z',
    modpackVersionFirstAdded: '5.19.0', modpackVersionLastUpdated: '5.24.0', rootMod: name.startsWith('@'), folderName: name, pbos: [], extensions: [], availablePbos: [], availableExtensions: [], ...extra
});

const installed: [string, string, string][] = [
    ['@CBA_A3', '5.19.0', '5.24.0'], ['@CUP Terrains - Core', '5.19.0', '5.23.11'], ['@CUP Terrains - Maps', '5.19.0', '5.23.11'], ['@CUP Terrains - Maps 2.0', '5.20.4', '5.23.11'],
    ['@CUP Units', '5.19.0', '5.24.1'], ['@CUP Vehicles', '5.19.0', '5.24.1'], ['@CUP Weapons', '5.19.0', '5.24.1'], ['@Jbad', '5.21.2', '5.21.2'],
    ['3CB BAF Equipment', '5.19.0', '5.24.2'], ['3CB BAF Vehicles', '5.19.0', '5.24.2'], ['3CB BAF Weapons', '5.19.0', '5.24.2'], ['3CB Factions', '5.19.0', '5.24.0'],
    ['ACE Compat - RHS', '5.20.0', '5.23.14'], ['Advanced Rappelling', '5.19.0', '5.19.0']
];

export const workshopMods = (attention = false) => [
    mod('450814997', 'EW Drone Jammer', 'Installed'),
    mod('450814998', 'O&T Expansion Eden', 'Installed'),
    mod('450814999', 'Kidal Terrain', 'InstalledPendingRelease', { statusMessage: 'Installed, ships with the next release', modpackVersionFirstAdded: null, modpackVersionLastUpdated: null }),
    ...installed.map(([name, added, updated], index) => mod(String(450815000 + index), name, 'Installed', { modpackVersionFirstAdded: added, modpackVersionLastUpdated: updated })),
    mod('450816000', 'Old Terrain', 'Uninstalled', { statusMessage: 'Uninstalled' }),
    ...attention ? [
        mod('450817000', 'Jet Pack Mod', 'InterventionRequired', { pbos: ['jetpack_core.pbo', 'jetpack_old.pbo'], availablePbos: ['jetpack_core.pbo', 'jetpack_fx.pbo', 'jetpack_debug.pbo'], lockedPbos: ['jetpack_debug.pbo'], conflictPbos: ['jetpack_fx.pbo'], availableExtensions: ['jetpack_x64.dll'] }),
        mod('450817001', 'Zeus Enhanced Extras', 'Error', { statusMessage: 'Download failed: Steam timed out', errorMessage: 'Download failed: Steam timed out' }),
        mod('450817002', 'RHS Compat ACE', 'Updating', { statusMessage: 'Updating, 64% downloaded' })
    ] : []
];

export const updatedDates = [
    { steamId: '450814997', updatedDate: '2026-10-25T10:00:00Z' },
    { steamId: '450814998', updatedDate: '2026-10-22T10:00:00Z' }
];
