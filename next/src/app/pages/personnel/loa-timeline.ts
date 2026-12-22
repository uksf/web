import { dayName, dayOf, isOp, isTraining, monday, range, shortDate, type Day } from './loa-dates';

export type Loa = { id: string; submitted: string; start: string; end: string; state: number; reason: string; emergency: boolean; late: boolean; name: string; inChainOfCommand: boolean; longTerm: boolean };
export type PagedLoas = { totalCount: number; data: Loa[] };
export type Tag = { text: string; colour: string };
export type GanttBar = { left: number; width: number; colour: string; west: boolean; east: boolean; text?: string; tags?: Tag[] };
export type GanttRow = { loa: Loa; dim: boolean; bar: GanttBar | null; label: { left: number; text: string; tags: Tag[] } | null };
export type Mark = { kind: 'op' | 'tr' | 'nw' | 'qsel'; left: number; width?: number };
export type Gantt = { axis: { left: number; text: string }[]; selected: { left: number; text: string } | null; marks: Mark[]; rows: GanttRow[] };
export type StripRow = { loa: Loa; colour: string; cells: string[]; tags: Tag[] };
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

function percent(day: number, start: Day, length: number) {
    return (day - start) / length * 100;
}

function ganttRow(loa: Loa, start: Day, length: number, target: Day | null): GanttRow {
    const from = dayOf(loa.start), to = dayOf(loa.end) + 1;
    const end = start + length;
    const tags = tagsOf(loa);
    const dim = !listed(loa, target);
    const left = Math.max(from, start), right = Math.min(to, end);
    if (right <= left) return { loa, dim, bar: null, label: null };
    const west = from < start, east = to > end;
    const bar = { left: percent(left, start, length), width: percent(right, start, length) - percent(left, start, length), colour: colourOf(loa), west, east };
    const until = `until ${dayName(to - 1)}`;
    if (west && right - left >= 7) return { loa, dim, bar: { ...bar, text: until, tags }, label: null };
    return { loa, dim, bar, label: { left: percent(right, start, length), text: west ? until : range(from, to - 1), tags } };
}

export function buildGantt(loas: Loa[], today: Day, target: Day | null): Gantt {
    const start = monday(target ?? today) - 7;
    const length = target === null ? 42 : 21;
    const days = Array.from({ length }, (_, index) => start + index);
    const centre = (day: Day) => percent(day + 0.5, start, length);
    const marks: Mark[] = days.flatMap((day): Mark[] => isOp(day) ? [{ kind: 'op', left: centre(day) }] : isTraining(day) ? [{ kind: 'tr', left: centre(day) }] : []);
    if (target !== null) marks.push({ kind: 'qsel', left: percent(target, start, length), width: 100 / length });
    if (today >= start && today < start + length) marks.push({ kind: 'nw', left: centre(today) });
    const rows = loas.map(loa => ganttRow(loa, start, length, target));
    return {
        axis: days.filter((_, index) => index % 7 === 0).map(day => ({ left: percent(day, start, length), text: shortDate(day) })),
        selected: target === null ? null : { left: centre(target), text: dayName(target) },
        marks,
        rows: target === null ? rows : [...rows.filter(row => !row.dim), ...rows.filter(row => row.dim)]
    };
}

export function buildStrips(loas: Loa[], today: Day, target: Day | null): Strips {
    const start = monday(target ?? today);
    const days = Array.from({ length: 14 }, (_, index) => start + index);
    const marker = (day: Day) => day === target ? ' qsl' : target === null && day === today ? ' qtd' : '';
    const kind = (day: Day) => isOp(day) ? 'qop' : isTraining(day) ? 'qtr' : '';
    return {
        weeks: [shortDate(start), shortDate(start + 7)],
        head: days.map((day, index) => ({ letter: letters[index % 7], cls: `${kind(day)}${marker(day)}`.trim() })),
        rows: loas.filter(loa => target === null || listed(loa, target)).map(loa => ({
            loa, colour: colourOf(loa), tags: tagsOf(loa).filter(tag => tag.text !== 'Long term'),
            cells: days.map(day => `${covers(loa, day) ? 'on' : ''}${marker(day)}`.trim())
        }))
    };
}
