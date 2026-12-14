import { audit, errors, logs } from '../../../src/admin/fixture';
import { discord } from '../../../src/admin/discord-fixture';

const summerEnds = Date.parse('2026-10-25T01:00:00Z');

export function london(at: string): string {
    const local = Date.parse(`${at}Z`);
    return new Date(local >= summerEnds ? local : local - 3600_000).toISOString();
}

export const auditRows = audit.map(([at, who, message], index) => ({ id: `a${index}`, timestamp: london(at), who, message, level: 1 }));
export const errorRows = errors.map((entry, index) => {
    const detail = Object.fromEntries(entry.detail ?? []);
    return { id: `e${index}`, timestamp: london(entry.at), statusCode: entry.status, method: entry.method, endpointName: entry.endpoint === '—' ? '' : entry.endpoint, name: entry.user, message: entry.message, url: detail.URL ?? '', userId: detail['User ID'] ?? '', exception: detail.Exception ?? '', level: 2 };
});
const levels = { DEBUG: 0, INFO: 1, ERROR: 2, WARNING: 3 } as const;
export const basicRows = logs.map(([at, level, message], index) => ({ id: `l${index}`, timestamp: london(at), level: levels[level], message }));
const events = { JOINED: 0, LEFT: 1, BANNED: 2, UNBANNED: 3, 'MESSAGE DELETED': 4 } as const;
export const discordRows = discord.map(([at, event, who, id, message], index) => ({ id: `d${index}`, timestamp: london(at), discordUserEventType: events[event], instigatorName: who, instigatorId: id, message, channelName: '', name: '' }));

export const paged = <T>(data: T[], totalCount = data.length) => ({ data, totalCount });
