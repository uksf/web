import type { ApiClient } from '../../core/api';
import { clipText, safeRoute } from './feedback-redact';

export type FeedbackApiError = { method: string; path: string; status: number; at: string };
type Held = { apiErrors: FeedbackApiError[]; consoleErrors: string[] };

const nothing = (): Held => ({ apiErrors: [], consoleErrors: [] });
let held = nothing();

function keep<T>(list: T[], item: T) {
    list.push(item);
    if (list.length > 20) list.shift();
}

function recordedPath(path: string): string {
    try {
        return clipText(safeRoute(path).split('?')[0], 300);
    } catch {
        return '[unreadable path]';
    }
}

function consoleRecord(args: unknown[]): string {
    const error = args.find(item => item instanceof Error);
    const name = error && /^[A-Za-z]{1,40}$/.test(error.name) ? error.name : 'console.error';
    return `${name} at ${new Date().toISOString()}`;
}

export function installFeedbackErrors(api: ApiClient): () => void {
    const mine = nothing();
    held = mine;
    const realError = console.error;
    console.error = (...args: unknown[]) => {
        keep(mine.consoleErrors, consoleRecord(args));
        realError(...args);
    };
    api.observer = ({ method, path, status }) => {
        if (path.startsWith('/feedback-captures')) return;
        keep(mine.apiErrors, { method, path: recordedPath(path), status, at: new Date().toISOString() });
    };
    return () => {
        console.error = realError;
        api.observer = null;
        held = nothing();
    };
}

export function readFeedbackErrors(): Held {
    return { apiErrors: held.apiErrors.slice(), consoleErrors: held.consoleErrors.slice() };
}
