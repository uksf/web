import type { Status } from './ops-missions-bits';

export type LastPlayed = { date?: string; pill?: [string, Status]; times?: string };
export type MissionFile = { map: string; colour: string; name: string; size: string; uploaded: string; last: LastPlayed };

const chernarus = { map: 'Chernarus', colour: '#7a9153' };
const vr = { map: 'VR', colour: '#06b6d4' };
const altis = { map: 'Altis', colour: '#c2a878' };

export const activeFiles: MissionFile[] = [
    { ...chernarus, name: 'kr_iron_wake_3', size: '612 KB', uploaded: '8 Dec', last: { pill: ['Iron Wake 3 · Sat 12 Dec', 'Scheduled'] } },
    { ...chernarus, name: 'kr_grey_heron_1', size: '598 KB', uploaded: '6 Dec', last: { pill: ['Grey Heron 1 · Sat 19 Dec', 'Scheduled'] } },
    { ...chernarus, name: 'kr_iron_wake_2', size: '604 KB', uploaded: '1 Dec', last: { date: 'Sat 5 Dec', pill: ['Iron Wake 2', 'Complete'] } },
    { ...vr, name: 'NPCVoiceTest', size: '44.7 KB', uploaded: '22 Nov', last: { date: 'Sun 22 Nov', times: '3 times' } },
    { ...chernarus, name: 'kr_iron_wake_1', size: '587 KB', uploaded: '24 Nov', last: { date: 'Sat 28 Nov', pill: ['Iron Wake 1', 'Complete'] } },
    { map: 'Takistan', colour: '#d4a574', name: 'Fieldcraft_week1', size: '71.7 KB', uploaded: '2 Mar', last: { date: 'Sat 14 Mar', times: '2 times' } },
    { map: 'Lythium', colour: '#c89963', name: 'UKSF_Liberation', size: '10.9 MB', uploaded: '2 Mar', last: { date: 'Sat 21 Mar', times: '6 times' } },
    { ...altis, name: 'UKSFAltisOps', size: '46.0 KB', uploaded: '2 Mar', last: { date: 'Wed 9 Dec', times: '14 times' } },
    { ...altis, name: 'UKSFATCourseV2', size: '87.7 KB', uploaded: '2 Mar', last: { date: 'Wed 4 Nov', times: '5 times' } },
    { ...altis, name: 'Persistence_Sandbox', size: '41.4 KB', uploaded: '2 Mar', last: { date: 'Fri 30 Oct', times: '9 times' } },
    { map: 'Tanoa', colour: '#2d9d5f', name: 'Saltmarsh_Recce', size: '156.6 KB', uploaded: '13 Jun 2025', last: { date: 'Sat 13 Jun 2025' } },
    { ...vr, name: 'PATCHINGTEST', size: '74.7 KB', uploaded: '29 Aug 2022', last: {} },
];

export type MapGroup = { map: string; colour: string; lastUpload: string };

export const mapGroups: MapGroup[] = [
    { map: 'Altis', colour: '#c2a878', lastUpload: 'Last upload 2 Mar' },
    { map: 'Chernarus', colour: '#7a9153', lastUpload: 'Last upload 8 Dec' },
    { map: 'Lythium', colour: '#c89963', lastUpload: 'Last upload 2 Mar' },
    { map: 'Takistan', colour: '#d4a574', lastUpload: 'Last upload 2 Mar' },
    { map: 'Tanoa', colour: '#2d9d5f', lastUpload: 'Last upload 13 Jun' },
    { map: 'VR', colour: '#06b6d4', lastUpload: 'Last upload 22 Nov' },
];

export const archivedFiles: MissionFile[] = [
    { map: 'Malden', colour: '#7cb0d4', name: 'salt_tide_1', size: '177 KB', uploaded: '10 Dec', last: { date: 'Sat 1 Dec' } },
    { map: 'Kapaulio', colour: '#4ba0c4', name: 'deep_ridge_4', size: '736 KB', uploaded: '10 Dec', last: { date: 'Wed 5 Dec' } },
    { map: 'Tanoa', colour: '#2d9d5f', name: 'stone_marsh_6', size: '106 KB', uploaded: '10 Dec', last: { date: 'Fri 3 Dec' } },
    { map: 'Altis', colour: '#c2a878', name: 'crown_hollow_5', size: '235 KB', uploaded: '9 Dec', last: {} },
    { map: 'Altis', colour: '#c2a878', name: 'ember_fall_1', size: '416 KB', uploaded: '9 Dec', last: {} },
    { map: 'Altis', colour: '#c2a878', name: 'red_watch_6', size: '939 KB', uploaded: '9 Dec', last: { date: 'Fri 9 Dec', times: '3 times' } },
    { map: 'Altis', colour: '#c2a878', name: 'red_fall_5', size: '549 KB', uploaded: '9 Dec', last: { date: 'Fri 10 Dec' } },
    { map: 'Altis', colour: '#c2a878', name: 'deep_line_4', size: '352 KB', uploaded: '9 Dec', last: { date: 'Sun 2 Dec' } },
    { map: 'Malden', colour: '#7cb0d4', name: 'stone_gate_2', size: '345 KB', uploaded: '9 Dec', last: {} },
    { map: 'Kapaulio', colour: '#4ba0c4', name: 'ember_lance_1', size: '103 KB', uploaded: '9 Dec', last: { date: 'Sun 7 Dec' } },
    { map: 'Altis', colour: '#c2a878', name: 'crown_tide_1', size: '612 KB', uploaded: '8 Dec', last: { date: 'Wed 4 Dec', times: '5 times' } },
    { map: 'Altis', colour: '#c2a878', name: 'night_fall_6', size: '587 KB', uploaded: '8 Dec', last: { date: 'Sun 9 Dec', times: '5 times' } },
    { map: 'Altis', colour: '#c2a878', name: 'grey_spear_1', size: '119 KB', uploaded: '8 Dec', last: { date: 'Wed 21 Jun', times: '2 times' } },
    { map: 'Altis', colour: '#c2a878', name: 'salt_wake_5', size: '187 KB', uploaded: '8 Dec', last: {} },
];
