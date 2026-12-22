import { test as base, expect, type Page } from '@playwright/test';
import { origin } from './origin';

type State = { account: string | null; tab: string | null; persistent: string | null; local: string | null; published: (string | null)[]; pending: string[]; unexpected: string[] };
type Method = 'login' | 'loginWithPasskey' | 'resetPassword' | 'signup' | 'impersonate' | 'stopImpersonating' | 'refresh';
type Window = { tab: {
    start: (name: string, method: Method, args: unknown[]) => void;
    reply: (path: string, body: unknown, status: number, token?: string, abort?: string) => boolean;
    logout: () => string | null;
    removal: (oldValue: string) => void;
    state: () => State;
    result: (name: string) => string | undefined;
} };

const served = ['/src/', '/test/', '/@', '/node_modules/'];

export class Tab {
    constructor(readonly page: Page) {}

    start(name: string, method: Method, ...args: unknown[]): Promise<void> {
        return this.page.evaluate(([n, m, a]) => (window as unknown as Window).tab.start(n, m, a), [name, method, args] as const);
    }

    async reply(path: string, body: unknown, status = 200, token?: string, abort?: string): Promise<void> {
        await expect.poll(() => this.page.evaluate(([p, b, s, t, a]) => (window as unknown as Window).tab.reply(p, b, s, t ?? undefined, a ?? undefined), [path, body, status, token ?? null, abort ?? null] as const), { message: `request ${path} ${token ?? ''}` }).toBe(true);
    }

    async load(from: string, to: string, id: string): Promise<void> {
        await this.reply('/auth/refresh', { token: to }, 200, from);
        await this.reply('/accounts', { id, membershipState: 2 }, 200, to);
    }

    async done(name: string, outcome = 'resolved'): Promise<void> {
        await expect.poll(() => this.page.evaluate(n => (window as unknown as Window).tab.result(n), name), { message: `${name} outcome` }).toBe(outcome);
    }

    logout(): Promise<string | null> { return this.page.evaluate(() => (window as unknown as Window).tab.logout()); }
    removal(oldValue: string): Promise<void> { return this.page.evaluate(value => (window as unknown as Window).tab.removal(value), oldValue); }
    state(): Promise<State> { return this.page.evaluate(() => (window as unknown as Window).tab.state()); }
    seed(local: string | null, tab?: string, persistent?: string): Promise<void> {
        return this.page.evaluate(([l, t, p]) => {
            if (l === null) localStorage.removeItem('access_token');
            else localStorage.setItem('access_token', l);
            if (t) sessionStorage.setItem('access_token', t);
            if (p) sessionStorage.setItem('access_persistent', p);
        }, [local, tab ?? null, persistent ?? null] as const);
    }

    async signIn(name: string, method: Method, args: unknown[], token: string, id: string): Promise<void> {
        await this.start(name, method, ...args);
        const path = { login: '/auth/login', loginWithPasskey: '/auth/passkey', resetPassword: '/auth/passwordReset/', signup: '/accounts/create', impersonate: '/auth/impersonate?', stopImpersonating: '/auth/impersonate/stop', refresh: '' }[method];
        if (path) await this.reply(path, { token });
        await this.load(token, token, id);
        await this.done(name);
    }
}

export const test = base.extend<{ open: (before?: (tab: Tab) => Promise<void>) => Promise<Tab> }>({
    open: async ({ context }, use) => {
        const blocked: string[] = [];
        const tabs: Tab[] = [];
        await context.route('**/*', route => {
            const url = new URL(route.request().url());
            if (url.origin === origin && url.pathname === '/__inert') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>inert</title>' });
            if (url.origin === origin && served.some(prefix => url.pathname.startsWith(prefix))) return route.continue();
            blocked.push(url.href);
            return route.abort();
        });
        await use(async before => {
            const page = await context.newPage();
            await page.goto(`${origin}/__inert`);
            const tab = new Tab(page);
            if (before) await before(tab);
            await page.evaluate(async () => { await import('/test/core-tab-page.ts'); });
            tabs.push(tab);
            return tab;
        });
        for (const tab of tabs) expect((await tab.state()).unexpected, 'unexpected in-page fetch').toEqual([]);
        expect(blocked, 'unexpected network request').toEqual([]);
    }
});

export { expect };
