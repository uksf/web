export type DiscordEvent = 'JOINED' | 'LEFT' | 'BANNED' | 'UNBANNED' | 'MESSAGE DELETED';
export type DiscordEntry = [at: string, event: DiscordEvent, who: string, id: string, message: string];

export const discordTotal = 311;

export const discordColour: Record<DiscordEvent, string> = { JOINED: '#8fc79a', LEFT: '#9e9e9e', BANNED: '#e57373', UNBANNED: '#8aa4c0', 'MESSAGE DELETED': '#e0b43c' };

export const discordFilters: [string, DiscordEvent][] = [['Joined', 'JOINED'], ['Left', 'LEFT'], ['Banned', 'BANNED'], ['Unbanned', 'UNBANNED'], ['Message deleted', 'MESSAGE DELETED']];

export const discord: DiscordEntry[] = [
    ['2026-10-17T14:23:00', 'JOINED', 'redwing', '1229566668370055772', 'Joined (No connected account)'],
    ['2026-10-17T14:08:13', 'LEFT', 'redwing', '1229566668370055772', 'Left (No connected account)'],
    ['2026-10-11T21:27:48', 'LEFT', 'saltmarsh', '1265537577974523159', 'Left (Connected account - Pte.Gallagher.S, Discharged)'],
    ['2026-09-20T20:20:17', 'JOINED', 'kevin_96924', '1551719285511032922', 'Joined (No connected account)'],
    ['2026-09-15T16:34:15', 'LEFT', 'heronwatch', '650037846521937934', 'Left (No connected account)'],
    ['2026-09-07T22:26:13', 'LEFT', 'antlers', '1576367007047063168', 'Left (Connected account - Pte.Wren.B, Confirmed)'],
    ['2026-09-07T22:22:59', 'JOINED', 'antlers', '1576367007047063168', 'Joined (Connected account - Pte.Wren.B, Confirmed)'],
];
