export type AuditEntry = [at: string, who: string, message: string];
export type ErrorEntry = { at: string; status: number; method: string; endpoint: string; user: string; message: string; detail?: [string, string][] };
export type LogLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';
export type LogEntry = [at: string, level: LogLevel, message: string];

export const auditTotal = '1,482';

export const audit: AuditEntry[] = [
    ['2026-10-26T21:08:17', 'SqnLdr.Hartley.J', "Game server stopped 'Main'"],
    ['2026-10-26T20:32:57', 'SqnLdr.Hartley.J', "Game server launched 'Kestrel_Strike_3.Kapaulio.pbo' on 'Main'"],
    ['2026-10-25T19:38:29', 'Maj.Ashworth.R', "Game server launched 'Fieldcraft_week1.Takistan.pbo' on 'Dev'"],
    ['2026-10-25T19:37:20', 'Maj.Ashworth.R', "Game server 'Dev' updated: 'Mods' changed: added: '@uksf' removed: '@uksf_dev'"],
    ['2026-10-24T21:35:33', 'WO2.Kendrick.D', 'Discharge request approved by WO2.Kendrick.D for Pte.Gallagher.S from Member to Discharged because Inactive for 8 weeks with no LOA'],
    ['2026-10-24T20:13:01', 'Capt.Pemberton.L', 'Updated document at Basic Training\\Week 2: Weapons handling'],
    ['2026-10-24T19:55:12', 'Pte.Fenwick.C', 'Loa request created for Pte.Fenwick.C from 26 Oct 2026 to 28 Oct 2026'],
    ['2026-10-23T22:34:58', 'CSgt.Moorcroft.A', 'Transfer request created for Pte.Wren.B from Reserves to Boat Troop'],
    ['2026-10-23T18:40:20', 'Lt.Varley.M', 'Promotion request created for Pte.Ellingham.O from Private to Lance Corporal'],
    ['2026-10-22T22:28:26', 'Sgt.Holloway.P', 'Updated document at Medical\\Casualty care SOP'],
    ['2026-10-22T22:26:27', 'Sgt.Holloway.P', 'Created document at Medical\\Medic kit list'],
    ['2026-10-22T20:04:41', 'SqnLdr.Hartley.J', "Game server killed 'Dev' in stop phase None"],
    ['2026-10-21T21:33:02', 'Maj.Ashworth.R', 'Rank updated for Cpl.Okafor.N from Lance Corporal to Corporal'],
    ['2026-10-21T19:02:15', 'FltLt.Calloway.E', 'Unit updated for SAC.Draycott.H from RAF Cranwell to Combat Ready'],
    ['2026-10-20T18:20:44', 'SqnLdr.Hartley.J', "NPC voice 'mirela' moods generated"],
    ['2026-10-20T18:12:09', 'SqnLdr.Hartley.J', "Mission 'kr_strike_3.Kapaulio.pbo' uploaded"],
];

const notRunning = { status: 400, method: 'POST', endpoint: 'GameServers.StopServer', user: 'SqnLdr.Hartley.J', message: "Server is not running. This shouldn't happen" };

export const errors: ErrorEntry[] = [
    { at: '2026-10-23T01:52:54', ...notRunning },
    { at: '2026-10-23T01:52:52', ...notRunning },
    {
        at: '2026-10-21T20:11:07', status: 500, method: 'POST', endpoint: 'Modpack.Rebuild', user: 'Maj.Ashworth.R', message: 'Object reference not set to an instance of an object.',
        detail: [['URL', '/modpack/builds/963/rebuild'], ['Endpoint', 'Modpack.Rebuild'], ['User ID', '61a0c2...9e44'], ['Name', 'Maj.Ashworth.R'], ['Exception', 'NullReferenceException']],
    },
    { at: '2026-10-20T17:33:12', status: 405, method: 'GET', endpoint: '—', user: 'Guest', message: 'MethodNotAllowed' },
];

export const logTotal = '9,316';

export const logs: LogEntry[] = [
    ['2026-10-26T18:54:25', 'INFO', 'Discord bot is not started when running locally or in verify mode'],
    ['2026-10-22T22:22:10', 'INFO', 'Killed 1 leftover servers'],
    ['2026-10-22T22:22:09', 'INFO', "Process monitor detected server 'Quaternary' is offline"],
    ['2026-10-22T22:22:09', 'INFO', "Process monitor detected server 'Main' is offline"],
    ['2026-10-20T19:25:34', 'INFO', "Process monitor detected server 'Dev' is offline"],
    ['2026-10-20T19:24:04', 'ERROR', 'Server on API port 6800 shut down without its save stored by the API: unsaved'],
    ['2026-10-20T19:24:03', 'WARNING', 'Mission session 3bbf0380-b661-4882-8ee3-81815909e033 ended without a persistence save'],
    ['2026-10-20T19:08:29', 'INFO', 'npc stream: 7 frames, first at 0ms, last at 1398ms'],
    ['2026-10-20T19:08:26', 'INFO', "NPC guarded turn '2:63' via jev=enter: tags=[back_off] directive=back_off jev=316ms write=793ms"],
    ['2026-10-20T19:08:25', 'INFO', "npc_turn: '2:63' name='hassan' match=None gaze=True decision=Answer text='I said I can guarantee that it won't come back to me'"],
    ['2026-10-20T19:08:25', 'INFO', "npc_turn: '2:60' stays silent (not addressed)"],
    ['2026-10-20T19:08:15', 'INFO', 'npc stream: 6 frames, first at 0ms, last at 1124ms'],
    ['2026-10-20T19:02:41', 'DEBUG', 'Cache invalidated for accounts after rank update'],
];

export const levelColour: Record<LogLevel, string> = { DEBUG: '#9e9e9e', INFO: '#8aa4c0', WARNING: '#e0b43c', ERROR: '#e57373' };

export const statusColour = (status: number) => status >= 500 ? '#e57373' : '#e0b43c';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function longDate(at: string) {
    const [date, time] = at.split('T');
    const [year, month, day] = date.split('-');
    return `${+day} ${months[+month - 1]} ${year}, ${time.slice(0, 5)}`;
}

export function shortDate(at: string, seconds = true) {
    const [date, time] = at.split('T');
    const [, month, day] = date.split('-');
    return `${day}/${month} ${seconds ? time : time.slice(0, 5)}`;
}

export const variableGroups = ['BUILD', 'CLACKS', 'DID', 'DISCORD', 'DOCUMENTS', 'FEATURE', 'FRONTEND', 'INSTAGRAM', 'LAUNCHER', 'MISSION', 'MISSIONS', 'MODPACK', 'NPC', 'PERMISSIONS', 'RECRUITMENT', 'SERVER', 'TEAMSPEAK', 'TESTER', 'UNIT'] as const;

export const variables: [string, string][] = [
    ['DISCORD_BOT_ACCOUNT_ID', '734481066514400dde925066'],
    ['DISCORD_CONNECTION_LOGGING', 'false'],
    ['DISCORD_FILTER_WEEKLY_EVENTS', 'Weekly Events Announcement'],
    ...variableGroups.filter(group => group !== 'DISCORD').map((group): [string, string] => [`${group}_EXAMPLE`, 'dummy-value']),
];
