import { test, expect } from '@playwright/test';

function hideLocks(): void {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
}

function remember(): void {
    localStorage.setItem('access_session', JSON.stringify({ token: 'remembered', owner: 'owner-a', revision: 'rev-a' }));
    localStorage.setItem('access_token', 'remembered');
    localStorage.setItem('access_owner', 'owner-a');
}

function holdMutex(): Promise<void> {
    const dbName = 'uksf-session';
    const storeName = 'mutex';
    return new Promise((resolve, reject) => {
        const open = indexedDB.open(dbName, 1);
        open.onerror = () => reject(open.error ?? new Error('mutex open failed'));
        open.onupgradeneeded = () => {
            if (!open.result.objectStoreNames.contains(storeName)) open.result.createObjectStore(storeName);
        };
        open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction(storeName, 'readwrite');
            let release = false;
            let settled = false;
            const done = new Promise<void>(finish => {
                const end = () => { if (!settled) { settled = true; finish(); } };
                tx.oncomplete = end;
                tx.onabort = end;
            });
            const pump = () => {
                if (release) return;
                const request = tx.objectStore(storeName).get('uksf-session');
                request.onsuccess = () => pump();
                request.onerror = () => reject(request.error ?? new Error('mutex hold failed'));
            };
            (window as unknown as { releaseMutex: () => Promise<void> }).releaseMutex = () => {
                release = true;
                return done;
            };
            pump();
            resolve();
        };
    });
}

test('without Web Locks a fresh claim survives logout while the other tab waits on the session store', async ({ page, context }) => {
    await page.goto('/');
    const other = await context.newPage();
    await other.goto('/');
    await page.evaluate(hideLocks);
    await page.evaluate(remember);
    await page.evaluate(holdMutex);
    const finished = other.evaluate(async () => {
        Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
        const { Session } = await import('/src/core/session.ts');
        sessionStorage.setItem('access_token', 'remembered');
        sessionStorage.setItem('access_persistent', 'true');
        sessionStorage.setItem('access_owner', 'owner-a');
        sessionStorage.setItem('access_revision', 'rev-a');
        new Session(sessionStorage, localStorage).clear();
        localStorage.setItem('logout_called', '1');
        const start = Date.now();
        while (!localStorage.getItem('mutex_released') && Date.now() - start < 3000) await new Promise(resolve => setTimeout(resolve, 20));
        const deadline = Date.now() + 1000;
        while (localStorage.getItem('access_token') === 'remembered' && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
        return localStorage.getItem('access_token');
    });
    try {
        await expect.poll(() => page.evaluate(() => localStorage.getItem('logout_called')), 'logout never reached the shared session').toBe('1');
        expect(await page.evaluate(() => localStorage.getItem('access_token')), 'logout removed the shared session outside the lock').toBe('remembered');
        await page.evaluate(async () => {
            localStorage.setItem('access_session', JSON.stringify({ token: 'fresh', owner: 'owner-b', revision: 'rev-b' }));
            localStorage.setItem('access_token', 'fresh');
            localStorage.setItem('access_owner', 'owner-b');
            await (window as unknown as { releaseMutex: () => Promise<void> }).releaseMutex();
            localStorage.setItem('mutex_released', '1');
        });
        const adopted = other.evaluate(async () => {
            const { Session } = await import('/src/core/session.ts');
            sessionStorage.clear();
            return new Session(sessionStorage, localStorage).stored()?.token ?? null;
        });
        expect([await page.evaluate(() => localStorage.getItem('access_token')), await adopted, await finished], 'the new claim did not survive logout').toEqual(['fresh', 'fresh', 'fresh']);
    } finally {
        await page.evaluate(() => (window as unknown as { releaseMutex?: () => Promise<void> }).releaseMutex?.()).catch(() => undefined);
    }
});

test('without Web Locks a fresh claim survives a stale refresh while the other tab waits on the session store', async ({ page, context }) => {
    await page.goto('/');
    const other = await context.newPage();
    await other.goto('/');
    await page.evaluate(hideLocks);
    await page.evaluate(remember);
    await page.evaluate(holdMutex);
    const early = other.evaluate(async () => {
        Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
        const { Session } = await import('/src/core/session.ts');
        const { Auth } = await import('/src/core/auth.ts');
        const { ApiClient } = await import('/src/core/api.ts');
        sessionStorage.setItem('access_token', 'remembered');
        sessionStorage.setItem('access_persistent', 'true');
        sessionStorage.setItem('access_owner', 'owner-a');
        sessionStorage.setItem('access_revision', 'rev-a');
        const session = new Session(sessionStorage, localStorage);
        const fetch = (async (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.endsWith('/auth/refresh')) return new Response(JSON.stringify({ token: 'stale' }), { status: 200 });
            if (url.endsWith('/accounts')) return new Response(JSON.stringify({ id: 'user-a', membershipState: 2 }), { status: 200 });
            return new Response('missing', { status: 404 });
        }) as typeof globalThis.fetch;
        const auth = new Auth(new ApiClient('https://api.example', () => session.token, fetch), session);
        void auth.refresh().then(() => localStorage.setItem('refresh_settled', localStorage.getItem('access_token') ?? 'gone'), (error: Error) => localStorage.setItem('refresh_settled', `error:${error.name}`));
        await new Promise(resolve => setTimeout(resolve, 400));
        return localStorage.getItem('access_token');
    });
    try {
        expect(await early, 'stale refresh wrote the shared session outside the lock').toBe('remembered');
        await page.evaluate(async () => {
            localStorage.setItem('access_session', JSON.stringify({ token: 'fresh', owner: 'owner-b', revision: 'rev-b' }));
            localStorage.setItem('access_token', 'fresh');
            localStorage.setItem('access_owner', 'owner-b');
            await (window as unknown as { releaseMutex: () => Promise<void> }).releaseMutex();
            localStorage.setItem('mutex_released', '1');
        });
        await expect.poll(() => page.evaluate(() => localStorage.getItem('refresh_settled')), 'stale refresh never finished after the lock').toBe('fresh');
        const adopted = await other.evaluate(async () => {
            const { Session } = await import('/src/core/session.ts');
            sessionStorage.clear();
            return new Session(sessionStorage, localStorage).stored()?.token ?? null;
        });
        expect([await page.evaluate(() => localStorage.getItem('access_token')), adopted], 'the new claim did not survive the stale refresh').toEqual(['fresh', 'fresh']);
    } finally {
        await page.evaluate(() => (window as unknown as { releaseMutex?: () => Promise<void> }).releaseMutex?.()).catch(() => undefined);
    }
});
