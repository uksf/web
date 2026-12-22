import { redact, safeRoute } from './feedback-redact';

export type FeedbackApiError = { method: string; path: string; status: number; at: string };

const apiErrors: FeedbackApiError[] = [];
const consoleErrors: string[] = [];
let installed = false;

function pathOf(input: RequestInfo | URL): string {
    const raw = input instanceof Request ? input.url : input instanceof URL ? input.href : input;
    try {
        return safeRoute(raw);
    } catch {
        return 'invalid';
    }
}

export function installFeedbackErrors(fetcher: typeof fetch = globalThis.fetch): void {
    if (installed) return;
    installed = true;
    const originalError = console.error;
    console.error = (...args: unknown[]) => {
        consoleErrors.push(redact(args.map(item => item instanceof Error ? item.message : String(item)).join(' ')));
        if (consoleErrors.length > 20) consoleErrors.shift();
        originalError(...args);
    };
    const originalFetch = fetcher.bind(globalThis);
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const response = await originalFetch(input, init);
        const path = pathOf(input);
        if (response.status >= 400 && !path.startsWith('/feedback-captures')) {
            const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).slice(0, 16);
            apiErrors.push({ method, path: path.split('?')[0].slice(0, 300), status: response.status, at: new Date().toISOString() });
            if (apiErrors.length > 20) apiErrors.shift();
        }
        return response;
    };
}

export function readFeedbackErrors() {
    return { apiErrors: apiErrors.slice(), consoleErrors: consoleErrors.slice() };
}
