import { ApiClient } from '../src/core/api';
import { Auth, isAbort } from '../src/core/auth';
import { Session } from '../src/core/session';

type Held = { url: string; auth: string; resolve: (response: Response) => void };
type Method = 'login' | 'loginWithPasskey' | 'resetPassword' | 'signup' | 'impersonate' | 'stopImpersonating' | 'refresh';

const pending: Held[] = [];
const unexpected: string[] = [];
const results: Record<string, string> = {};
const controllers: Record<string, AbortController> = {};
const published: (string | null)[] = [];

window.fetch = ((input: RequestInfo | URL) => {
    unexpected.push(String(input));
    return Promise.reject(new Error(`unexpected fetch ${String(input)}`));
}) as typeof fetch;

const held = ((input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((resolve, reject) => {
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? '';
    const entry = { url: String(input), auth, resolve };
    pending.push(entry);
    init?.signal?.addEventListener('abort', () => {
        pending.splice(pending.indexOf(entry), 1);
        reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
    }, { once: true });
})) as typeof fetch;

const session = new Session(sessionStorage, localStorage);
const auth = new Auth(new ApiClient('https://api.invalid', () => session.token, held), session);
auth.subscribe(() => published.push(auth.getSnapshot().account?.id ?? null));
addEventListener('storage', event => auth.sharedChanged(event));

function take(path: string, token?: string): Held | undefined {
    const index = pending.findIndex(entry => entry.url.includes(path) && (token === undefined || entry.auth === `Bearer ${token}`));
    return index < 0 ? undefined : pending.splice(index, 1)[0];
}

function call(method: Method, args: unknown[], signal: AbortSignal): Promise<void> {
    if (method === 'refresh') return auth.refresh();
    return (auth[method] as (...values: unknown[]) => Promise<void>)(...args, signal);
}

const tab = {
    start(name: string, method: Method, args: unknown[]): void {
        const controller = new AbortController();
        controllers[name] = controller;
        results[name] = 'pending';
        call(method, args, controller.signal).then(() => { results[name] = 'resolved'; }, error => { results[name] = isAbort(error) ? 'aborted' : 'rejected'; });
    },
    reply(path: string, body: unknown, status: number, token?: string, abort?: string): boolean {
        const entry = take(path, token);
        if (!entry) return false;
        entry.resolve(new Response(JSON.stringify(body), { status }));
        if (abort) controllers[abort].abort();
        return true;
    },
    logout(): string | null {
        auth.logout();
        return localStorage.getItem('access_token');
    },
    removal(oldValue: string): void {
        dispatchEvent(new StorageEvent('storage', { key: 'access_token', oldValue, newValue: null, storageArea: localStorage }));
    },
    state() {
        return {
            account: auth.getSnapshot().account?.id ?? null,
            tab: sessionStorage.getItem('access_token'),
            persistent: sessionStorage.getItem('access_persistent'),
            local: localStorage.getItem('access_token'),
            published: [...published],
            pending: pending.map(entry => `${entry.url.replace('https://api.invalid', '')} ${entry.auth}`.trim()),
            unexpected: [...unexpected]
        };
    },
    result(name: string): string | undefined { return results[name]; }
};

Object.assign(window, { tab });
