import type { ReactNode } from 'react';

export type LogLevel = 'error' | 'warning' | 'info' | 'trace';
export type LogTags = { mods: string[]; components: string[]; level: LogLevel | null };
export const levels: LogLevel[] = ['error', 'warning', 'info', 'trace'];

export function lineTags(line: string): LogTags {
    const mods: string[] = [];
    const components: string[] = [];
    for (const match of line.matchAll(/\[([A-Za-z]\w*)\]\s*\(([A-Za-z]\w*)\)/g)) {
        if (!mods.includes(match[1])) mods.push(match[1]);
        if (!components.includes(match[2])) components.push(match[2]);
    }
    return { mods, components, level: lineLevel(line) };
}

function lineLevel(line: string): LogLevel | null {
    if (/^Error[ :]/.test(line) || /\bERROR\b/.test(line) || /\bError\b/.test(line)) return 'error';
    if (/\bWARNING\b/.test(line) || /\bWarning\b/.test(line)) return 'warning';
    if (/\bINFO\b/.test(line)) return 'info';
    if (/\bTRACE\b/.test(line)) return 'trace';
    return null;
}

export type LogFilters = { levels: string[]; mods: string[]; components: string[] };

export function passes(tags: LogTags, filters: LogFilters): boolean {
    if (filters.levels.length && (!tags.level || !filters.levels.includes(tags.level))) return false;
    if (filters.mods.length && !tags.mods.some(mod => filters.mods.includes(mod))) return false;
    if (filters.components.length && !tags.components.some(component => filters.components.includes(component))) return false;
    return true;
}

function marked(text: string, query: string): ReactNode {
    const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
    if (at < 0) return text;
    return <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{marked(text.slice(at + query.length), query)}</>;
}

const levelClass: Record<LogLevel, string> = { error: 'r-er', warning: 'r-wn', info: 'r-in', trace: 'r-in' };

export function LineText({ line, query, times }: { line: string; query: string; times: boolean }) {
    const stamp = line.match(/^(\s*\d{1,2}:\d{2}:\d{2}(?:\.\d+)?)\s?/);
    const rest = stamp ? line.slice(stamp[0].length) : line;
    const level = lineLevel(rest);
    const whole = level === 'error' || level === 'warning' || /^Mission (file|world|id):/.test(rest);
    const tag = rest.match(/^(\[\w+\])\s*(\(\w+\))?\s*(\w+:)?(.*)$/);
    const ts = stamp && times ? <span className="r-ts">{stamp[1].trim()} </span> : null;
    if (whole) return <span>{ts}<span data-feedback-secret className={level ? levelClass[level] : 'r-ms'}>{marked(rest, query)}</span></span>;
    if (tag) return <span>{ts}<span data-feedback-secret><span className="r-tg">{tag[1]}</span>
        {tag[2] ? <> <span className="r-cp">{tag[2]}</span></> : null}
        {tag[3] ? <> <span className={level ? levelClass[level] : 'r-in'}>{tag[3]}</span></> : null}
        {marked(tag[4], query)}</span></span>;
    return <span>{ts}<span data-feedback-secret>{marked(rest, query)}</span></span>;
}

export function lineTime(line: string): string {
    return line.match(/^\s*(\d{1,2}:\d{2}:\d{2})/)?.[1] ?? '';
}
