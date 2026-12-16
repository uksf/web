import { expect, test, type Page } from '@playwright/test';

const remembered = { token: 'remembered', owner: 'owner-a', revision: 'rev-a' };

function plantShared(): void {
    localStorage.setItem('access_session', JSON.stringify({ token: 'remembered', owner: 'owner-a', revision: 'rev-a' }));
    localStorage.setItem('access_token', 'remembered');
    localStorage.setItem('access_owner', 'owner-a');
}

function plantTab(): void {
    sessionStorage.setItem('access_token', 'remembered');
    sessionStorage.setItem('access_persistent', 'true');
    sessionStorage.setItem('access_owner', 'owner-a');
    sessionStorage.setItem('access_revision', 'rev-a');
}

function breakOpen(): void {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    indexedDB.open = () => { throw new Error('indexedDB open failed'); };
}

function holdMutex(): Promise<void> {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open('uksf-session', 1);
        open.onerror = () => reject(open.error ?? new Error('mutex open failed'));
        open.onupgradeneeded = () => {
            if (!open.result.objectStoreNames.contains('mutex')) open.result.createObjectStore('mutex');
        };
        open.onsuccess = () => {
            const tx = open.result.transaction('mutex', 'readwrite');
            let release = false;
            const pump = () => {
                if (release) return;
                const request = tx.objectStore('mutex').get('uksf-session');
                request.onsuccess = () => pump();
                request.onerror = () => reject(request.error ?? new Error('mutex hold failed'));
            };
            (window as unknown as { releaseMutex: () => void }).releaseMutex = () => { release = true; };
            pump();
            resolve();
        };
    });
}

async function logoutRemembered(page: Page): Promise<void> {
    await page.evaluate(async () => {
        const { Auth } = await import('/src/core/auth.ts');
        const { Session } = await import('/src/core/session.ts');
        const { ApiClient } = await import('/src/core/api.ts');
        const session = new Session(sessionStorage, localStorage);
        new Auth(new ApiClient('https://api.example', () => session.token, fetch), session).logout();
    });
}

async function boot(page: Page): Promise<{ sent: string[]; account: string | null }> {
    return page.evaluate(async () => {
        const sent: string[] = [];
        const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? '';
            if (url.includes('settings.json')) return new Response(JSON.stringify({ apiUrl: 'https://api.example' }));
            sent.push(auth);
            if (url.includes('/auth/refresh')) return new Response(JSON.stringify({ token: 'restored', id: 'restored-user' }));
            if (url.includes('/accounts')) return new Response(JSON.stringify({ id: 'restored-user', membershipState: 2 }));
            return new Response('missing', { status: 404 });
        }) as typeof fetch;
        const { createCore } = await import('/src/core/core.ts');
        const core = await createCore({
            local: localStorage,
            session: sessionStorage,
            fetch: fetcher,
            currentUrl: () => '/home',
            navigate: () => undefined,
            forbidden: () => undefined,
            connection: () => ({ start: async () => undefined, stop: async () => undefined, on: () => undefined, off: () => undefined, onreconnected: () => undefined, onclose: () => undefined, invoke: async () => 'ok' })
        });
        const account = core.auth.getSnapshot().account?.id ?? null;
        await core.dispose();
        return { sent, account };
    });
}

test('a continuously throwing session store never sends a revoked bearer', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(plantShared);
    await page.evaluate(plantTab);
    await page.evaluate(breakOpen);
    await logoutRemembered(page);
    expect(await page.evaluate(() => localStorage.getItem('access_token')), 'logout deleted the shared credential without the lock').toBe(remembered.token);
    await page.reload();
    await page.evaluate(breakOpen);
    const result = await boot(page);
    expect(result.sent, `continuously throwing open sent ${result.sent.join(',') || 'nothing'}`).toEqual([]);
    expect(result.account, 'continuously throwing open published an account').toBeNull();
});

test('an open that fails at logout and works after reload never sends the revoked bearer', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(plantShared);
    await page.evaluate(plantTab);
    await page.evaluate(breakOpen);
    await logoutRemembered(page);
    await page.evaluate(() => localStorage.removeItem('access_session'));
    await page.reload();
    const result = await boot(page);
    expect(result.sent, `reload after a failed open sent ${result.sent.join(',') || 'nothing'}`).toEqual([]);
    expect(result.account, 'reload after a failed open published an account').toBeNull();
});

test('a reload before queued removal runs never sends the revoked bearer', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => { Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined }); });
    await page.evaluate(plantShared);
    await page.evaluate(plantTab);
    await page.evaluate(holdMutex);
    await logoutRemembered(page);
    expect(await page.evaluate(() => localStorage.getItem('access_token')), 'queued removal cleared the bearer before reload').toBe(remembered.token);
    await page.reload();
    const result = await boot(page);
    expect(result.sent, `reload before removal sent ${result.sent.join(',') || 'nothing'}`).toEqual([]);
    expect(result.account, 'reload before removal published an account').toBeNull();
});

test('a bootstrap 401 does not retry that generation on the next boot', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(plantShared);
    const first = await page.evaluate(async () => {
        const sent: string[] = [];
        const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? '';
            if (url.includes('settings.json')) return new Response(JSON.stringify({ apiUrl: 'https://api.example' }));
            sent.push(auth);
            return new Response(JSON.stringify({ error: 'expired', statusCode: 401 }), { status: 401 });
        }) as typeof fetch;
        const { createCore } = await import('/src/core/core.ts');
        const core = await createCore({
            local: localStorage, session: sessionStorage, fetch: fetcher, currentUrl: () => '/home', navigate: () => undefined, forbidden: () => undefined,
            connection: () => ({ start: async () => undefined, stop: async () => undefined, on: () => undefined, off: () => undefined, onreconnected: () => undefined, onclose: () => undefined, invoke: async () => 'ok' })
        });
        await core.dispose();
        return sent;
    });
    expect(first, 'the first boot did not send the remembered bearer').toEqual(['Bearer remembered']);
    await page.reload();
    const second = await boot(page);
    expect(second.sent, `the next boot retried ${second.sent.join(',') || 'nothing'}`).toEqual([]);
});

test('a newer claim with the same bearer bytes still boots', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(plantShared);
    await page.evaluate(plantTab);
    await page.evaluate(breakOpen);
    await logoutRemembered(page);
    await page.reload();
    const owner = await page.evaluate(async () => {
        const { Auth } = await import('/src/core/auth.ts');
        const { Session } = await import('/src/core/session.ts');
        const { ApiClient } = await import('/src/core/api.ts');
        const session = new Session(sessionStorage, localStorage);
        const fetcher = (async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/accounts')) return new Response(JSON.stringify({ id: 'newer-user', membershipState: 2 }));
            return new Response(JSON.stringify({ token: 'remembered' }));
        }) as typeof fetch;
        const auth = new Auth(new ApiClient('https://api.example', () => session.token, fetcher), session);
        await auth.login('a@example.com', 'secret', true);
        sessionStorage.clear();
        return localStorage.getItem('access_owner');
    });
    const result = await boot(page);
    const adopted = await page.evaluate(() => sessionStorage.getItem('access_owner'));
    expect([result.sent[0], result.account, adopted], 'the newer claim did not boot').toEqual(['Bearer remembered', 'restored-user', owner]);
});

test('temporary logout leaves another tab’s remembered claim', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(plantShared);
    const other = await context.newPage();
    await other.goto('/');
    await other.evaluate(async () => {
        const { Auth } = await import('/src/core/auth.ts');
        const { Session } = await import('/src/core/session.ts');
        const { ApiClient } = await import('/src/core/api.ts');
        const session = new Session(sessionStorage, localStorage);
        const fetcher = (async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes('/accounts')) return new Response(JSON.stringify({ id: 'guest', membershipState: 2 }));
            return new Response(JSON.stringify({ token: 'guest' }));
        }) as typeof fetch;
        const auth = new Auth(new ApiClient('https://api.example', () => session.token, fetcher), session);
        await auth.login('a@example.com', 'secret', false);
        auth.logout();
    });
    expect(await page.evaluate(() => localStorage.getItem('access_token')), 'temporary logout removed the other tab').toBe('remembered');
    await page.reload();
    const result = await boot(page);
    expect([result.sent[0], result.account], 'temporary logout revoked the other tab').toEqual(['Bearer remembered', 'restored-user']);
});
