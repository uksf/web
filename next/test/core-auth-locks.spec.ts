import { test, expect } from '@playwright/test';

test('two browser tabs keep a claim that lands while logout waits on the real session lock', async ({ page, context }) => {
    await page.goto('/');
    const other = await context.newPage();
    await other.goto('/');
    await page.evaluate(() => {
        localStorage.setItem('access_session', JSON.stringify({ token: 'remembered', owner: 'owner-a', revision: 'rev-a' }));
        localStorage.setItem('access_token', 'remembered');
        localStorage.setItem('access_owner', 'owner-a');
        const held = new Promise<void>(resolve => {
            (window as unknown as { releaseLock: () => void }).releaseLock = resolve;
        });
        void navigator.locks.request('uksf-session', () => held);
    });
    const finished = other.evaluate(async () => {
        const { Session } = await import('/src/core/session.ts');
        sessionStorage.setItem('access_token', 'remembered');
        sessionStorage.setItem('access_persistent', 'true');
        sessionStorage.setItem('access_owner', 'owner-a');
        sessionStorage.setItem('access_revision', 'rev-a');
        new Session(sessionStorage, localStorage).clear();
        const start = Date.now();
        let busy = true;
        while (busy && Date.now() - start < 2000) {
            const state = await navigator.locks.query();
            busy = state.pending.some(request => request.name === 'uksf-session') || state.held.some(lock => lock.name === 'uksf-session');
            if (busy) await new Promise(resolve => setTimeout(resolve, 20));
        }
        return localStorage.getItem('access_token');
    });
    await expect.poll(() => page.evaluate(async () => {
        const state = await navigator.locks.query();
        return state.pending.some(request => request.name === 'uksf-session');
    }), 'logout never waited on the real session lock').toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('access_token')), 'logout removed the shared session outside the lock').toBe('remembered');
    await page.evaluate(() => {
        localStorage.setItem('access_session', JSON.stringify({ token: 'fresh', owner: 'owner-b', revision: 'rev-b' }));
        localStorage.setItem('access_token', 'fresh');
        localStorage.setItem('access_owner', 'owner-b');
        (window as unknown as { releaseLock: () => void }).releaseLock();
    });
    await expect.poll(() => page.evaluate(async () => {
        const state = await navigator.locks.query();
        return state.pending.some(request => request.name === 'uksf-session') || state.held.some(lock => lock.name === 'uksf-session');
    }), 'the session lock never released').toBe(false);
    const shared = await page.evaluate(() => localStorage.getItem('access_token'));
    const adopted = await other.evaluate(async () => {
        const { Session } = await import('/src/core/session.ts');
        return new Session(sessionStorage, localStorage).stored()?.token ?? null;
    });
    expect([shared, adopted, await finished], 'the new claim did not survive logout').toEqual(['fresh', 'fresh', 'fresh']);
});
