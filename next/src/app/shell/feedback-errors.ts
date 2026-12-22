import { clipText, redact, safeRoute } from './feedback-redact';

export type FeedbackApiError = { method: string; path: string; status: number; at: string };
type Held = { apiErrors: FeedbackApiError[]; consoleErrors: string[] };

const nothing = (): Held => ({ apiErrors: [], consoleErrors: [] });
let held = nothing();

function pathOf(input: RequestInfo | URL): string {
    const raw = input instanceof Request ? input.url : input instanceof URL ? input.href : input;
    try {
        return safeRoute(raw);
    } catch {
        return 'invalid';
    }
}

function keep<T>(list: T[], item: T) {
    list.push(item);
    if (list.length > 20) list.shift();
}

export function installFeedbackErrors(): () => void {
    const mine = nothing();
    held = mine;
    const realError = console.error;
    const realFetch = window.fetch;
    console.error = (...args: unknown[]) => {
        keep(mine.consoleErrors, redact(args.map(item => item instanceof Error ? item.message : String(item)).join(' ')));
        realError(...args);
    };
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const response = await realFetch.call(window, input, init);
        const path = pathOf(input);
        if (response.status >= 400 && !path.startsWith('/feedback-captures')) {
            const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).slice(0, 16);
            keep(mine.apiErrors, { method, path: clipText(path.split('?')[0], 300), status: response.status, at: new Date().toISOString() });
        }
        return response;
    };
    return () => {
        console.error = realError;
        window.fetch = realFetch;
        held = nothing();
    };
}

export function readFeedbackErrors(): Held {
    return { apiErrors: held.apiErrors.slice(), consoleErrors: held.consoleErrors.slice() };
}
