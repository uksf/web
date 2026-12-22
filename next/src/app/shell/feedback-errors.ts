import type { ApiClient } from '../../core/api';
import { clipText, redact, safeRoute } from './feedback-redact';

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

export function installFeedbackErrors(api: ApiClient): () => void {
    const mine = nothing();
    held = mine;
    const realError = console.error;
    console.error = (...args: unknown[]) => {
        keep(mine.consoleErrors, redact(args.map(item => item instanceof Error ? item.message : String(item)).join(' ')));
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
