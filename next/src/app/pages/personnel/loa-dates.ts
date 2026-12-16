export type Day = number;

const dayMs = 86_400_000;
const london = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
const formats = {
    short: new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }),
    weekday: new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short' }),
    long: new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
};

function londonParts(time: Date) {
    const parts = Object.fromEntries(london.formatToParts(time).map(part => [part.type, part.value]));
    return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour) };
}

export function ukToday(now: Date = new Date()): Day {
    const { year, month, day } = londonParts(now);
    return Date.UTC(year, month - 1, day) / dayMs;
}

export function ukHour(now: Date = new Date()): number {
    return londonParts(now).hour;
}

export function dayOf(value: string): Day {
    return ukToday(new Date(value));
}

export const dateOf = (day: Day) => new Date(day * dayMs);

export function londonBoundary(day: Day, end: boolean): Date {
    const wallTime = day * dayMs + (end ? dayMs - 1000 : 0);
    let instant = wallTime;
    for (let attempt = 0; attempt < 2; attempt++) {
        const parts = londonParts(new Date(instant));
        const londonHour = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour);
        const offset = londonHour - Math.floor(instant / 3_600_000) * 3_600_000;
        instant = wallTime - offset;
    }
    return new Date(instant);
}
export const weekday = (day: Day) => dateOf(day).getUTCDay();
export const monday = (day: Day) => day - (weekday(day) + 6) % 7;
export const isOp = (day: Day) => weekday(day) === 6;
export const isTraining = (day: Day) => weekday(day) === 3;

export function nextWeekday(today: Day, target: number): Day {
    return today + (target - weekday(today) + 7) % 7;
}

export const shortDate = (day: Day) => formats.short.format(dateOf(day));
export const weekdayName = (day: Day) => formats.weekday.format(dateOf(day));
export const longDate = (day: Day) => formats.long.format(dateOf(day));
export const dayName = (day: Day) => `${weekdayName(day)} ${shortDate(day)}`;
export const isoDay = (day: Day) => dateOf(day).toISOString().slice(0, 10);

export function parseIsoDay(value: string | null): Day | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
    return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / dayMs : null;
}

export function parseUkDay(value: string): Day | null {
    const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
    if (!match) return null;
    const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const time = Date.UTC(year, month - 1, day);
    const date = new Date(time);
    return date.getUTCDate() === day && date.getUTCMonth() === month - 1 ? time / dayMs : null;
}

export function range(start: Day, end: Day): string {
    if (start === end) return dayName(start);
    const a = dateOf(start), b = dateOf(end);
    const sameMonth = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
    return sameMonth ? `${weekdayName(start)} ${a.getUTCDate()} to ${dayName(end)}` : `${dayName(start)} to ${dayName(end)}`;
}

export function requested(value: string): string {
    const time = new Date(value);
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', year: 'numeric' }).format(time);
    const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(time);
    return `${date}, ${clock}`;
}
