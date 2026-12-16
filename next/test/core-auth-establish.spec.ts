import { expect, test, type Page } from '@playwright/test';

const changes = [
    { name: 'logout', token: null },
    { name: 'a new claim', token: 'fresh-bearer' },
    { name: 'impersonation start', token: 'viewed-bearer' },
    { name: 'impersonation stop', token: 'admin-bearer' }
] as const;

async function holdBootstrap(page: Page): Promise<void> {
    await page.evaluate(async () => {
        const { Auth } = await import('/src/core/auth.ts');
        const { Session } = await import('/src/core/session.ts');
        const { ApiClient } = await import('/src/core/api.ts');
        const published: Array<{ id: string | null; permissions: string[] }> = [];
        let release = () => undefined as void;
        const gate = new Promise<void>(resolve => { release = resolve; });
        (window as unknown as { releaseBootstrap: () => void }).releaseBootstrap = release;
        const fetcher = (async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/auth/refresh') || url.includes('/accounts')) {
                localStorage.setItem('bootstrap_held', '1');
                await gate;
            }
            if (url.includes('/auth/refresh')) return new Response(JSON.stringify({ token: 'stale' }));
            if (url.includes('/accounts')) return new Response(JSON.stringify({ id: 'old-user', membershipState: 2 }));
            return new Response('missing', { status: 404 });
        }) as typeof fetch;
        const session = new Session(sessionStorage, localStorage);
        const auth = new Auth(new ApiClient('https://api.example', () => session.token, fetcher), session);
        auth.subscribe(() => {
            const snap = auth.getSnapshot();
            published.push({ id: snap.account?.id ?? null, permissions: [...snap.permissions] });
        });
        void auth.refresh().then(() => {
            localStorage.setItem('bootstrap_result', JSON.stringify({ published, tab: sessionStorage.getItem('access_token'), account: auth.getSnapshot().account?.id ?? null, permissions: auth.getSnapshot().permissions }));
        }, (error: Error) => {
            localStorage.setItem('bootstrap_result', JSON.stringify({ published, tab: sessionStorage.getItem('access_token'), account: auth.getSnapshot().account?.id ?? null, permissions: auth.getSnapshot().permissions, error: error.name }));
        });
        const start = Date.now();
        while (!localStorage.getItem('bootstrap_held') && Date.now() - start < 3000) await new Promise(resolve => setTimeout(resolve, 20));
    });
}

async function mutate(page: Page, name: string): Promise<void> {
    await page.evaluate(async name => {
        const { Auth } = await import('/src/core/auth.ts');
        const { Session } = await import('/src/core/session.ts');
        const { ApiClient } = await import('/src/core/api.ts');
        const next = name === 'a new claim' ? 'fresh-bearer' : name === 'impersonation start' ? 'viewed-bearer' : 'admin-bearer';
        const fetcher = (async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/accounts')) return new Response(JSON.stringify({ id: 'winner', membershipState: 2 }));
            return new Response(JSON.stringify({ token: next }));
        }) as typeof fetch;
        const auth = new Auth(new ApiClient('https://api.example', () => new Session(sessionStorage, localStorage).token, fetcher), new Session(sessionStorage, localStorage));
        if (name === 'logout') auth.logout();
        if (name === 'a new claim') await auth.login('a@example.com', 'secret', true);
        if (name === 'impersonation start') await auth.impersonate('user-2');
        if (name === 'impersonation stop') await auth.stopImpersonating();
    }, name);
}

for (const change of changes) {
    test(`a fresh tab does not adopt a stale bootstrap after ${change.name}`, async ({ page, context }) => {
        await page.goto('/');
        const current = change.name === 'impersonation stop' ? 'viewed-bearer' : 'remembered';
        await page.evaluate(({ token, owner, revision }) => {
            localStorage.setItem('access_session', JSON.stringify({ token, owner, revision }));
            localStorage.setItem('access_token', token);
            localStorage.setItem('access_owner', owner);
            sessionStorage.setItem('access_token', token);
            sessionStorage.setItem('access_persistent', 'true');
            sessionStorage.setItem('access_owner', owner);
            sessionStorage.setItem('access_revision', revision);
        }, { token: current, owner: 'owner-a', revision: 'rev-a' });
        const fresh = await context.newPage();
        await fresh.goto('/');
        await holdBootstrap(fresh);
        expect(await fresh.evaluate(() => localStorage.getItem('bootstrap_held')), `${change.name} bootstrap never sent`).toBe('1');
        await mutate(page, change.name);
        await expect.poll(() => page.evaluate(() => localStorage.getItem('access_token')), `${change.name} did not commit`).toBe(change.token);
        const winning = await page.evaluate(() => localStorage.getItem('access_session'));
        await fresh.evaluate(() => (window as unknown as { releaseBootstrap: () => void }).releaseBootstrap());
        await expect.poll(() => fresh.evaluate(() => localStorage.getItem('bootstrap_result')), `${change.name} bootstrap never finished`).not.toBeNull();
        const result = JSON.parse(await fresh.evaluate(() => localStorage.getItem('bootstrap_result') ?? '{}')) as { published: Array<{ id: string | null; permissions: string[] }>; tab: string | null; account: string | null };
        expect([result.published, result.tab, result.account, await page.evaluate(() => localStorage.getItem('access_session'))], `${change.name} published or stored the stale session`).toEqual([[], null, null, winning]);
    });
}

const temporary = [
    { name: 'password login', kind: 'login' },
    { name: 'passkey login', kind: 'passkey' },
    { name: 'password reset', kind: 'reset' },
    { name: 'temporary refresh', kind: 'refresh' },
    { name: 'impersonation', kind: 'impersonate' },
    { name: 'stop', kind: 'stop' }
] as const;

function canary(): void {
    localStorage.setItem('access_session', JSON.stringify({ token: 'shared-canary', owner: 'owner-c', revision: 'rev-c' }));
    localStorage.setItem('access_token', 'shared-canary');
    localStorage.setItem('access_owner', 'owner-c');
}

function breakOpen(): void {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    indexedDB.open = () => { throw new Error('indexedDB open failed'); };
}

async function runTemporary(page: Page, kind: string, abort: boolean): Promise<{ tab: string | null; account: string | null; shared: string | null; error: string }> {
    return page.evaluate(async ({ kind, abort }) => {
        const { Auth } = await import('/src/core/auth.ts');
        const { Session } = await import('/src/core/session.ts');
        const { ApiClient } = await import('/src/core/api.ts');
        if (kind === 'refresh' || kind === 'impersonate' || kind === 'stop') {
            sessionStorage.setItem('access_token', 'temp');
            sessionStorage.setItem('access_persistent', 'false');
            sessionStorage.setItem('access_owner', 'tab-owner');
            sessionStorage.setItem('access_revision', 'tab-rev');
        }
        const controller = new AbortController();
        const fetcher = (async (input: RequestInfo | URL) => {
            const url = String(input);
            if (abort && url.includes('/accounts')) {
                controller.abort();
                const error = new Error('The operation was aborted');
                error.name = 'AbortError';
                throw error;
            }
            if (url.includes('/accounts')) return new Response(JSON.stringify({ id: 'temp-user', membershipState: 2 }));
            return new Response(JSON.stringify({ token: 'committed-bearer' }));
        }) as typeof fetch;
        const session = new Session(sessionStorage, localStorage);
        const auth = new Auth(new ApiClient('https://api.example', () => session.token, fetcher), session);
        const signal = controller.signal;
        const start = kind === 'login' ? auth.login('a@example.com', 'secret', false, signal)
            : kind === 'passkey' ? auth.loginWithPasskey({ flowId: 'flow', credential: { id: 'key' } }, false, signal)
            : kind === 'reset' ? auth.resetPassword('code-1', 'a@example.com', 'secret', false, signal)
            : kind === 'refresh' ? auth.refresh()
            : kind === 'impersonate' ? auth.impersonate('user-2', signal)
            : auth.stopImpersonating(signal);
        let error = '';
        try { await start; } catch (caught) { error = caught instanceof Error ? caught.name : 'error'; }
        return { tab: sessionStorage.getItem('access_token'), account: auth.getSnapshot().account?.id ?? null, shared: localStorage.getItem('access_token'), error };
    }, { kind, abort });
}

for (const op of temporary) {
    test(`a throwing session store still commits temporary ${op.name} and skips it when aborted`, async ({ page }) => {
        await page.goto('/');
        await page.evaluate(canary);
        await page.evaluate(breakOpen);
        const aborted = await runTemporary(page, op.kind, true);
        const before = op.kind === 'refresh' || op.kind === 'impersonate' || op.kind === 'stop' ? 'temp' : null;
        const abortedAs = op.kind === 'refresh' ? '' : 'AbortError';
        expect([aborted.tab, aborted.account, aborted.shared, aborted.error], `${op.name} committed after abort`).toEqual([before, null, 'shared-canary', abortedAs]);
        await page.evaluate(() => sessionStorage.clear());
        const committed = await runTemporary(page, op.kind, false);
        expect([committed.tab, committed.account, committed.shared, committed.error], `${op.name} did not commit in the tab`).toEqual(['committed-bearer', 'temp-user', 'shared-canary', '']);
    });
}
