import { words } from '../../skeleton';

export type ServiceRecordEntry = { occurence: string; notes?: string | null; timestamp: string };
export type AccountSettings = { notificationsEmail: boolean; notificationsTeamspeak: boolean; sr1Enabled: boolean };
export type ProfileAccount = {
    id: string;
    membershipState: number;
    displayName?: string;
    firstname?: string;
    lastname?: string;
    email?: string;
    nation?: string;
    rank?: string;
    unitAssignment?: string;
    roleAssignment?: string;
    steamname?: string | null;
    discordId?: string | null;
    teamspeakIdentities?: number[] | null;
    serviceRecord?: ServiceRecordEntry[] | null;
    settings?: AccountSettings;
    application?: unknown;
};
export type Passkey = { id: string; credentialId: string; name: string; created: string; lastUsed: string | null };
export const passkeysPath = '/passkeys';
export type Passkeys = { hasPassword: boolean; passkeys: Passkey[] };
export type Loa = { id: string; start: string; end: string; reason: string; name: string; inChainOfCommand: boolean };
export type PagedLoas = { totalCount: number; data: Loa[] };
export type Discharge = { reason: string; timestamp: string };
export type DischargeCollection = { accountId: string; discharges: Discharge[]; reinstated: boolean };
export type Rank = { name: string; abbreviation: string };

export const membership = { unconfirmed: 0, confirmed: 1, member: 2, discharged: 3 } as const;

export const sampleAccount: ProfileAccount = {
    id: '', membershipState: membership.member, displayName: words(14), firstname: words(6), lastname: words(8), email: words(18), nation: '', rank: words(8), unitAssignment: words(12), roleAssignment: words(10), serviceRecord: [],
    settings: { notificationsEmail: false, notificationsTeamspeak: false, sr1Enabled: false }
};


const london = 'Europe/London';
const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: london });
const fullFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: london });
const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: london });
const yearFormat = new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone: london });

export const shortDate = (value: string) => dayFormat.format(new Date(value));
export const longDate = (value: string) => fullFormat.format(new Date(value));
export const monthYear = (value: string) => monthFormat.format(new Date(value));
const year = (value: string) => yearFormat.format(new Date(value));

export function leaveRange(start: string, end: string): string {
    const from = new Date(start);
    const to = new Date(end);
    return from.getFullYear() === to.getFullYear() ? `${shortDate(start)} to ${longDate(end)}` : `${longDate(start)} to ${longDate(end)}`;
}

export function serviceLength(since: string, now: Date): string {
    const start = new Date(since);
    const months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() - (now.getDate() < start.getDate() ? 1 : 0);
    const years = Math.floor(Math.max(months, 0) / 12);
    const rest = Math.max(months, 0) % 12;
    return years ? `${years} yr${years === 1 ? '' : 's'} ${rest} mo` : `${rest} mo`;
}

const capitalise = (text: string) => text ? text[0].toUpperCase() + text.slice(1) : text;

const headline = (entry: ServiceRecordEntry) => entry.occurence.split(/\. Please change your TeamSpeak/)[0].split(' because ')[0];

export type ServiceEvent = { title: string; detail: string; date: string; year: string; icon: string; kind: string; timestamp: string };

const kinds: [RegExp, string, string][] = [
    [/discharged/i, 'logout', 'k-dis'],
    [/promoted|demoted/i, 'military_tech', 'k-rank'],
    [/transferred/i, 'swap_horiz', 'k-move'],
    [/assigned|unassigned/i, 'badge', 'k-role'],
    [/accepted|application/i, 'how_to_reg', 'k-move']
];

export function serviceEvent(entry: ServiceRecordEntry): ServiceEvent {
    const [title, ...because] = entry.occurence.split(/\. Please change your TeamSpeak.*$/)[0].split(' because ');
    const detail = [because.join(' because '), entry.notes ?? ''].filter(Boolean).map(capitalise).join(' · ');
    const [, icon, kind] = kinds.find(([pattern]) => pattern.test(title)) ?? [null, 'history', 'k-other'];
    return { title: capitalise(title.replace(/^You have been /i, '').trim()), detail, date: shortDate(entry.timestamp), year: year(entry.timestamp), icon, kind, timestamp: entry.timestamp };
}

export function serviceEvents(record: ServiceRecordEntry[] | null | undefined): ServiceEvent[] {
    return [...(record ?? [])].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).map(serviceEvent);
}

export type RankStep = { rank: string; date: string; current: boolean };

export function rankSteps(record: ServiceRecordEntry[] | null | undefined, current: string | undefined): RankStep[] {
    const steps: { rank: string; date: string }[] = [];
    for (const entry of [...(record ?? [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
        const match = /(?:promoted|demoted) to ([^.,]+?)(?:\.|$)/i.exec(headline(entry));
        if (match) steps.push({ rank: match[1].trim(), date: monthYear(entry.timestamp) });
    }
    if (current && steps[steps.length - 1]?.rank !== current) steps.push({ rank: current, date: '' });
    return steps.map((step, index) => ({ ...step, current: index === steps.length - 1 }));
}

export function timeInRank(record: ServiceRecordEntry[] | null | undefined, now: Date): string | null {
    const last = [...(record ?? [])].filter(entry => /(?:promoted|demoted) to/i.test(headline(entry))).sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
    return last ? serviceLength(last.timestamp, now) : null;
}

export type Posting = { unit: string; range: string; current: boolean };

export function postings(record: ServiceRecordEntry[] | null | undefined): Posting[] {
    const moves = [...(record ?? [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).flatMap(entry => {
        const match = /transferred to ([^.]+?)(?: as | and |\.|$)/i.exec(headline(entry));
        return match ? [{ unit: match[1].trim(), timestamp: entry.timestamp }] : [];
    });
    return moves.map((move, index) => {
        const next = moves[index + 1];
        return { unit: move.unit, range: `${monthYear(move.timestamp)} to ${next ? monthYear(next.timestamp) : 'Now'}`, current: !next };
    }).reverse();
}

export function enlisted(record: ServiceRecordEntry[] | null | undefined): string | null {
    const sorted = [...(record ?? [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    return (sorted.find(entry => /accepted/i.test(entry.occurence)) ?? sorted[0])?.timestamp ?? null;
}

export function assignedCallsign(units: { name: string; callsign?: string | null }[] | undefined, unit: string | undefined): string | null {
    if (!units || !unit) return null;
    const callsign = units.find(item => item.name === unit)?.callsign?.trim();
    return callsign || null;
}

export function parentUnit(record: ServiceRecordEntry[] | null | undefined, unit: string | undefined): string | null {
    const current = postings(record)[0];
    if (!current || !unit) return null;
    const chain = current.unit.split(',').map(part => part.trim());
    return chain[0] === unit && chain[1] ? chain[1] : null;
}

const upperAt = (text: string, index: number) => text.slice(0, index) + text.charAt(index).toUpperCase() + text.slice(index + 1);

function nameChunk(chunk: string, first: boolean): string {
    if (!first && /^(van|von|der|la|d[aeio]|d[ao]s|dit)\s+.*$/i.test(chunk)) return chunk.toLowerCase();
    if (/^(i{3}|i{1,2}v?|v?i{1,2})[\s,]*$/i.test(chunk)) return chunk.toUpperCase();
    let result = upperAt(chunk.toLowerCase(), 0);
    if (/(^|\s)+(Mc|[DO]'|St\.|St[.]?\s|Dewolf)/i.test(result)) result = upperAt(result, 2);
    if (/(^|\s*)(Mac)(allist|arth|b|c(allu|art|ask|l|r|ull)|d|f|g|i(nn|nty|saa|v)|kinn|kn|l(a|ea|eo)|m|na[mu]|n[ei]|ph|q|ra|sw|ta|w)/i.test(result)) result = upperAt(result, 3);
    return result;
}

export function nameCase(value: string): string {
    const chunks = value.trim().match(/[^\s\-.,]*[\s\-.,]|[^\s\-.,]+$/g) ?? [];
    return chunks.map((chunk, index) => nameChunk(chunk, index === 0)).join('').trim();
}

export function newDisplayName(rank: string | null, firstName: string, lastName: string): string {
    const first = firstName.trim();
    return `${rank ? `${rank}.` : ''}${nameCase(lastName)}.${first ? first[0].toUpperCase() : '?'}`;
}

export const characterBlock = /[`±~!@#$%^&*§¡€¢¶•ªº«()_+={}|[\]\\:;"<>?,./]/g;
