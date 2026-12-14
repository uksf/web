export type ServerState = 'Running' | 'Launching' | 'Saving' | 'Waiting' | 'Offline';
export type ServerRow = { name: string; state: ServerState; href?: string };
export type LaunchProblem = { level: 'error' | 'warning'; title: string; detail: string };
export type LaunchResult = { failed: boolean; title: string; summary: string; problems: LaunchProblem[] };

export const stateColour: Record<ServerState, string> = {
    Running: 'var(--state-running)',
    Launching: 'var(--state-launching)',
    Saving: 'var(--state-saving)',
    Waiting: 'var(--state-waiting)',
    Offline: 'var(--state-offline)',
};

export const servers: ServerRow[] = [
    { name: 'Main', state: 'Running', href: '/ops/servers/Ops-17-Servers' },
    { name: 'Secondary', state: 'Launching', href: '/ops/servers/Ops-55-Launched-warnings' },
    { name: 'Tertiary', state: 'Saving', href: '/ops/servers/Ops-31-Servers-running' },
    { name: 'Quaternary', state: 'Offline', href: '/ops/servers/Ops-52-Server-offline' },
    { name: 'HALO', state: 'Offline' },
    { name: 'Vanilla', state: 'Offline' },
    { name: 'Dev', state: 'Waiting' },
    { name: 'RC', state: 'Offline', href: '/ops/servers/Ops-19-Edit-server' },
];

export const mods = ['@CBA_A3', '@CUP_Terrains_Core', '@CUP_Terrains_Maps', '@CUP_Units', '@CUP_Vehicles', '@CUP_Weapons', '@Kapaulio', '@uksf', '@uksf_ace', '@uksf_acre2', '@uksf_air', '@uksf_dependencies'];
export const serverOnlyMods = ['@uksf_server'];
export const players = ['Pte.Ellingham.O', 'LCpl.Moss.T', 'Cpl.Okafor.D', 'Tpr.Vance.R', 'Sgt.Reyes.M', 'Pte.Iqbal.S', 'Tpr.Kerr.A', 'Pte.Dunmore.L', 'LCpl.Hale.B', 'Tpr.Price.W', 'Pte.Byrne.C', 'Cpl.Novak.E'];

export const mainTiles: [string, string][] = [['Map', 'Chernarus'], ['Mission', 'kr_iron_wake_3'], ['Players', '24 of 40'], ['Uptime', '01:42:17'], ['Launched by', 'Auto-launch'], ['Headless clients', '1'], ['Environment', 'Release'], ['Ports', '2302 · API 6000']];
export const savingTiles: [string, string][] = [['Map', 'Altis'], ['Mission', 'UKSFAltisOps'], ['Players', '0 of 40'], ['Uptime', '03:10:44'], ['Launched by', 'Sgt.Reyes.M'], ['Headless clients', '0'], ['Environment', 'Release'], ['Ports', '2332 · API 6300']];
export const launchingTiles: [string, string][] = [['Map', 'Takistan'], ['Mission', 'Fieldcraft_week1'], ['Launched by', 'Cpl.Okafor.D'], ['Headless clients', '1'], ['Environment', 'Release'], ['Ports', '2322 · API 6200']];
export const offlineTiles: [string, string][] = [['Port', '2342'], ['API port', '6400'], ['Headless clients', '0'], ['Profile name', 'QuaternaryServer'], ['Environment', 'Release'], ['Run alone', 'No'], ['Server password', '••••••••'], ['Admin password', '••••••••••']];

export type MissionChoice = { name: string; map: string; played?: string; campaign?: string };
export const missionCount = 118;
export const defaultMission = 'Altis, UKSFATCourseV2';
export const missionCatalog: MissionChoice[] = [
    { name: 'kr_iron_wake_3', map: 'Chernarus', campaign: 'Iron Wake 3 · Sat 12 Dec' },
    { name: 'kr_iron_wake_2', map: 'Chernarus', played: 'Sat 5 Dec' },
    { name: 'NPCVoiceTest', map: 'VR', played: '3 Dec' },
    { name: 'kr_iron_wake_1', map: 'Chernarus', played: 'Sat 28 Nov' },
    { name: 'UKSFATCourseV2', map: 'Altis', played: '25 Nov' },
    { name: 'Fieldcraft_week1', map: 'Takistan', played: '21 Nov' },
];

export const launchFailed: LaunchResult = {
    failed: true, title: 'Did not launch', summary: 'Last launch · kr_iron_wake_3.Chernarus.pbo · 1 problem, 1 warning',
    problems: [
        { level: 'error', title: 'maxPlayers in description.ext is missing', detail: 'This item is required for the mission to launch' },
        { level: 'warning', title: 'Loading image was different', detail: 'The loading image uksf.paa was replaced with the default UKSF image' },
    ],
};

export const launchedWithWarning: LaunchResult = {
    failed: false, title: 'Launched with a warning', summary: 'Last launch · Fieldcraft_week1.Takistan.pbo · 1 warning',
    problems: [{ level: 'warning', title: 'Excess headless client slots dropped', detail: 'The mission has 3 headless client slots but Secondary configures 1. Dropped HC2, HC3' }],
};
