const zone = 'Europe/London';

const long = new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const short = new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const shortNoSeconds = new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const day = new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: 'numeric', month: 'short', year: 'numeric' });

function parts(format: Intl.DateTimeFormat, at: string | Date) {
    return Object.fromEntries(format.formatToParts(new Date(at)).map(part => [part.type, part.type === 'month' ? part.value.slice(0, 3) : part.value]));
}

export function longDate(at: string | Date): string {
    const p = parts(long, at);
    return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`;
}

export function shortDate(at: string | Date, seconds = true): string {
    const p = parts(seconds ? short : shortNoSeconds, at);
    return `${p.day}/${p.month} ${p.hour}:${p.minute}${seconds ? `:${p.second}` : ''}`;
}

const stamp = new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

export function dayTime(at: string | Date | number, seconds = false): string {
    const p = parts(stamp, new Date(at));
    return `${p.day} ${p.month}, ${p.hour}:${p.minute}${seconds ? `:${p.second}` : ''}`;
}

export function dayDate(at: string | Date): string {
    const p = parts(day, at);
    return `${p.day} ${p.month} ${p.year}`;
}

export function fullStamp(at: string | Date | number): string {
    const p = parts(stamp, new Date(at));
    return `${dayDate(new Date(at))}, ${p.hour}:${p.minute}:${p.second}`;
}

export const count = (value: number) => value.toLocaleString('en-GB');
