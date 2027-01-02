import { dayName, dayOf, isOp, isTraining, monday, range, shortDate, type Day } from './loa-dates';

export type Loa = { id: string; submitted: string; start: string; end: string; state: number; reason: string; emergency: boolean; late: boolean; name: string; inChainOfCommand: boolean; longTerm: boolean };
export type PagedLoas = { totalCount: number; data: Loa[] };
export type Tag = { text: string; colour: string };
export type GanttBar = { left: number; width: number; colour: string; west: boolean; east: boolean; text?: string; tags?: Tag[] };
export type OffWindow = { side: 'west' | 'east'; text: string; colour: string; shift: number };
export type PanLimits = { min: number; max: number };
export type GanttRow = { loa: Loa; dim: boolean; off: OffWindow | null; bar: GanttBar | null; label: { left: number; text: string; tags: Tag[] } | null };
export type Mark = { kind: 'op' | 'tr' | 'nw' | 'qsel'; left: number; width?: number };
export type Gantt = { axis: { left: number; text: string; alternate: boolean }[]; selected: { left: number; text: string } | null; marks: Mark[]; rows: GanttRow[] };
export type StripRow = { loa: Loa; off: OffWindow | null; colour: string; cells: string[]; tags: Tag[] };
export type Strips = { weeks: string[]; head: { letter: string; cls: string }[]; rows: StripRow[] };

const stateColours = ['late', 'approved', 'rejected'];
const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const colourOf = (loa: Loa) => stateColours[loa.state] ?? 'late';
export const covers = (loa: Loa, day: Day) => dayOf(loa.start) <= day && dayOf(loa.end) >= day;
export const listed = (loa: Loa, day: Day | null) => loa.state !== 2 && (day === null || covers(loa, day));

export const onLeave = (loas: Loa[], day: Day) => new Set(loas.filter(loa => listed(loa, day)).map(loa => loa.name)).size;

export function tagsOf(loa: Loa): Tag[] {
    return [
        ...(loa.late ? [{ text: 'Late', colour: 'late' }] : []),
        ...(loa.emergency ? [{ text: 'Emergency', colour: 'rejected' }] : []),
        ...(loa.longTerm ? [{ text: 'Long term', colour: 'train' }] : [])
    ];
}

function percent(day: number, start: number, length: number) {
    return (day - start) / length * 100;
}

const ganttStart = (today: Day, target: Day | null) => monday(target ?? today) - 7;
const stripsStart = (today: Day, target: Day | null) => monday(target ?? today);
export const ganttLength = (target: Day | null) => target === null ? 42 : 21;
export const stripsLength = 14;

function panLimits(loas: Loa[], base: Day, length: number): PanLimits {
    const weeks = (days: number) => Math.ceil(days / 7) * 7;
    const earliest = Math.min(base, ...loas.map(loa => dayOf(loa.start)));
    const latest = Math.max(base, ...loas.map(loa => dayOf(loa.end)));
    return { min: -weeks(base - earliest), max: weeks(Math.max(0, latest + 1 - base - length)) };
}

export const ganttLimits = (loas: Loa[], today: Day, target: Day | null) => panLimits(loas, ganttStart(today, target), ganttLength(target));
export const stripsLimits = (loas: Loa[], today: Day, target: Day | null) => panLimits(loas, stripsStart(today, target), stripsLength);

const shortRange = (from: Day, to: Day) => from === to ? shortDate(from) : `${shortDate(from)} to ${shortDate(to)}`;

function offWindow(loa: Loa, start: number, length: number, base: Day, lead: number, dates = range): OffWindow | null {
    const from = dayOf(loa.start), to = dayOf(loa.end);
    if (from < start + length && to + 1 > start) return null;
    return { side: to + 1 <= start ? 'west' : 'east', text: dates(from, to), colour: colourOf(loa), shift: monday(from) - lead - base };
}

function ganttRow(loa: Loa, start: number, length: number, target: Day | null, base: Day): GanttRow {
    const from = dayOf(loa.start), to = dayOf(loa.end) + 1;
    const end = start + length;
    const tags = tagsOf(loa);
    const dim = !listed(loa, target);
    const left = Math.max(from, start), right = Math.min(to, end);
    if (right <= left) return { loa, dim, off: offWindow(loa, start, length, base, 7), bar: null, label: null };
    const west = from < start, east = to > end;
    const bar = { left: percent(left, start, length), width: percent(right, start, length) - percent(left, start, length), colour: colourOf(loa), west, east };
    const until = `until ${dayName(to - 1)}`;
    if (west && right - left >= 7) return { loa, dim, off: null, bar: { ...bar, text: until, tags }, label: null };
    return { loa, dim, off: null, bar, label: { left: percent(right, start, length), text: west ? until : range(from, to - 1), tags } };
}

export function buildGantt(loas: Loa[], today: Day, target: Day | null, shift = 0): Gantt {
    const base = ganttStart(today, target);
    const start = base + shift;
    const length = ganttLength(target);
    const firstDay = Math.floor(start);
    const days = Array.from({ length: Math.ceil(start + length) - firstDay }, (_, index) => firstDay + index);
    const centre = (day: Day) => percent(day + 0.5, start, length);
    const marks: Mark[] = days.flatMap((day): Mark[] => isOp(day) ? [{ kind: 'op', left: centre(day) }] : isTraining(day) ? [{ kind: 'tr', left: centre(day) }] : []);
    if (target !== null) marks.push({ kind: 'qsel', left: percent(target, start, length), width: 100 / length });
    if (today >= start && today < start + length) marks.push({ kind: 'nw', left: centre(today) });
    const rows = loas.map(loa => ganttRow(loa, start, length, target, base));
    return {
        axis: days.filter(day => day >= start && day === monday(day)).map(day => ({ left: percent(day, start, length), text: shortDate(day), alternate: (day - base) / 7 % 2 !== 0 })),
        selected: target === null || target < start || target >= start + length ? null : { left: centre(target), text: dayName(target) },
        marks,
        rows: target === null ? rows : [...rows.filter(row => !row.dim), ...rows.filter(row => row.dim)]
    };
}

export function buildStrips(loas: Loa[], today: Day, target: Day | null, shift = 0): Strips {
    const base = stripsStart(today, target);
    const start = base + Math.round(shift / 7) * 7;
    const days = Array.from({ length: stripsLength }, (_, index) => start + index);
    const marker = (day: Day) => day === target ? ' qsl' : target === null && day === today ? ' qtd' : '';
    const kind = (day: Day) => isOp(day) ? 'qop' : isTraining(day) ? 'qtr' : '';
    return {
        weeks: [shortDate(start), shortDate(start + 7)],
        head: days.map((day, index) => ({ letter: letters[index % 7], cls: `${kind(day)}${marker(day)}`.trim() })),
        rows: loas.filter(loa => target === null || listed(loa, target)).map(loa => ({
            loa, off: offWindow(loa, start, stripsLength, base, 0, shortRange), colour: colourOf(loa), tags: tagsOf(loa).filter(tag => tag.text !== 'Long term'),
            cells: days.map(day => `${covers(loa, day) ? 'on' : ''}${marker(day)}`.trim())
        }))
    };
}
