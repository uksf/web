import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi, type Role } from '../mock-api';
import { homeNow, ironWake2, liveIronWake2, liveNow, mainServer, scheduleHandlers } from './home-fixtures';

const early = { ...ironWake2, launchedAt: '2026-11-04T19:00:00Z', launchedServerId: 's-main' };

async function open(page: Page, role: Role, servers: Parameters<typeof http.get>[1]) {
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role, extra: [http.get(`${apiUrl}/gameservers`, servers), ...scheduleHandlers([early])] });
    await page.goto('/home');
    await expect(page.getByTestId('hero').locator('h1')).toHaveText('Iron Wake 2');
}

async function expectUpcoming(page: Page) {
    await expect(page.getByTestId('hero').locator('.k').first()).toHaveText('Next main op · Operation Iron Wake');
    await expect(page.getByTestId('countdown')).toHaveText(/2d 23h\s*until start/);
    await expect(page.getByRole('region', { name: 'Live operation' })).toHaveCount(0);
}

test('an early launch is shown as upcoming while the server state has not arrived, and after it reports stopped', async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    let answered = false;
    await open(page, 'admin', async () => {
        await held;
        answered = true;
        return HttpResponse.json({ servers: [] });
    });
    await expectUpcoming(page);
    release();
    await expect.poll(() => answered).toBe(true);
    await expectUpcoming(page);
});

test('an early launch is shown as upcoming when the server state fails to load', async ({ page }) => {
    await open(page, 'admin', () => HttpResponse.json({ error: 'Servers unavailable', statusCode: 500 }, { status: 500 }));
    await expectUpcoming(page);
});

test('an early launch is live only once its server is confirmed running', async ({ page }) => {
    await open(page, 'admin', () => HttpResponse.json({ servers: [mainServer] }));
    await expect(page.getByRole('region', { name: 'Live operation' })).toContainText('Iron Wake 2 is live');
    await expect(page.getByTestId('hero').locator('.k').first()).toHaveText('Live now · Operation Iron Wake');
});

test('members, who cannot read server state, see an early launch as upcoming', async ({ page }) => {
    await open(page, 'member', () => HttpResponse.json({ servers: [mainServer] }));
    await expectUpcoming(page);
});

test('a live label requires a matching mission stem, not a running server id', async ({ page }) => {
    const other = { ...mainServer, status: { ...mainServer.status, mission: 'other_mission' } };
    const matching = { ...mainServer, status: { ...mainServer.status, mission: 'kr_iron_wake_2' } };
    const openLive = async (servers: typeof mainServer[] | 'hold') => {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await page.clock.setFixedTime(liveNow);
        let release = () => undefined;
        const held = new Promise<void>(resolve => { release = resolve; });
        await mockApi(page, {
            role: 'admin',
            extra: [
                http.get(`${apiUrl}/gameservers`, async () => {
                    if (servers === 'hold') await held;
                    return HttpResponse.json({ servers: servers === 'hold' ? [] : servers });
                }),
                ...scheduleHandlers([liveIronWake2])
            ]
        });
        await page.goto('/home');
        return release;
    };
    await openLive([other]);
    await expect(page.getByRole('region', { name: 'Live operation' })).not.toContainText('Iron Wake 2 is live');
    await expect(page.getByTestId('hero').locator('h1')).not.toHaveText('Iron Wake 2');
    await expect(page.getByTestId('week')).not.toContainText('Iron Wake 2');
    await openLive([matching]);
    await expect(page.getByRole('region', { name: 'Live operation' })).toContainText('Iron Wake 2 is live');
    await expect(page.getByTestId('hero').locator('.k').first()).toHaveText('Live now · Operation Iron Wake');
    await expect(page.getByTestId('week')).toContainText('Iron Wake 2');
    const release = await openLive('hold');
    await expect(page.getByRole('region', { name: 'Live operation' })).toHaveCount(0);
    await expect(page.getByTestId('hero').locator('.k').first()).not.toHaveText(/Live now/);
    release();
});

const reported = [
    { name: 'a dotted mission name', launched: 'kr_iron_wake_v1.2.Altis', server: 'kr_iron_wake_v1.2' },
    { name: 'a mission name the server reports in another case', launched: 'kr_iron_wake_2.Altis', server: 'KR_Iron_Wake_2' }
];
for (const { name, launched, server } of reported) {
    test(`${name} is live when the server reports it without the map`, async ({ page }) => {
        const running = { ...mainServer, status: { ...mainServer.status, mission: server } };
        await page.clock.setFixedTime(liveNow);
        await mockApi(page, { role: 'admin', extra: [http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers: [running] })), ...scheduleHandlers([{ ...liveIronWake2, missionName: launched }])] });
        await page.goto('/home');
        await expect(page.getByRole('region', { name: 'Live operation' })).toContainText('Iron Wake 2 is live');
    });
}

async function openStarted(page: Page, role: Role, servers: Parameters<typeof http.get>[1]) {
    const later = { ...ironWake2, id: 'iw3', title: 'Iron Wake 3', scheduledTime: '2026-11-08T19:30:00Z' };
    await page.clock.setFixedTime(liveNow);
    await mockApi(page, { role, extra: [http.get(`${apiUrl}/gameservers`, servers), ...scheduleHandlers([liveIronWake2, later])] });
    await page.goto('/home');
}

async function expectLive(page: Page) {
    await expect(page.getByRole('region', { name: 'Live operation' })).toContainText('Iron Wake 2 is live');
    await expect(page.getByTestId('hero').locator('h1')).toHaveText('Iron Wake 2');
    await expect(page.getByTestId('hero').locator('.k').first()).toHaveText('Live now · Operation Iron Wake');
    await expect(page.getByTestId('week')).toContainText('Iron Wake 2');
}

test('members, who cannot read server state, see a launched op as live once its start has passed', async ({ page }) => {
    await openStarted(page, 'member', () => HttpResponse.json({ servers: [] }));
    await expectLive(page);
});

test('a launched op past its start stays live when the server state fails to load', async ({ page }) => {
    await openStarted(page, 'admin', () => HttpResponse.json({ error: 'Servers unavailable', statusCode: 500 }, { status: 500 }));
    await expectLive(page);
});

test('a launched op past its start is not replaced by the next op while the server state loads', async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await openStarted(page, 'admin', async () => {
        await held;
        return HttpResponse.json({ servers: [mainServer] });
    });
    await expect(page.getByTestId('week')).toContainText('Iron Wake 2');
    await expect(page.getByTestId('hero')).not.toContainText('Iron Wake 3');
    await expect(page.getByTestId('hero').locator('.app-hero-skl')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Live operation' })).toHaveCount(0);
    release();
    await expectLive(page);
});

const unavailable = () => HttpResponse.json({ error: 'Servers unavailable', statusCode: 500 }, { status: 500 });
const refetchInterval = 60_000;

test('a live op stays live while a failed server state is requested again', async ({ page }) => {
    let requests = 0;
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.clock.install({ time: liveNow });
    await mockApi(page, {
        role: 'admin',
        extra: [http.get(`${apiUrl}/gameservers`, async () => {
            requests += 1;
            if (requests > 1) await held;
            return unavailable();
        }), ...scheduleHandlers([liveIronWake2])]
    });
    await page.goto('/home');
    await expectLive(page);
    await page.clock.runFor(refetchInterval);
    await expect.poll(() => requests).toBeGreaterThan(1);
    await expectLive(page);
    release();
});

async function openThenFail(page: Page, first: typeof mainServer[], missions: Parameters<typeof scheduleHandlers>[0], now = liveNow) {
    let requests = 0;
    await page.clock.install({ time: now });
    await mockApi(page, {
        role: 'admin',
        extra: [http.get(`${apiUrl}/gameservers`, () => {
            requests += 1;
            return requests > 1 ? unavailable() : HttpResponse.json({ servers: first });
        }), ...scheduleHandlers(missions)]
    });
    await page.goto('/home');
    return async () => {
        await page.clock.runFor(refetchInterval);
        await expect.poll(() => requests).toBeGreaterThan(1);
        await page.clock.runFor(refetchInterval);
        await expect.poll(() => requests, 'the failed answer must settle before the next request').toBeGreaterThan(2);
    };
}

test('a standalone running mission stays in the hero when later server requests fail', async ({ page }) => {
    const fail = await openThenFail(page, [mainServer], []);
    await expect(page.getByTestId('hero').locator('h1')).toHaveText('kr_iron_wake_2');
    await fail();
    await expect(page.getByTestId('hero').locator('h1')).toHaveText('kr_iron_wake_2');
});

test('a launched op past its start is live when server requests fail after an answer that showed no running server', async ({ page }) => {
    const fail = await openThenFail(page, [], [liveIronWake2]);
    await expect(page.getByTestId('week')).toBeVisible();
    await expect(page.getByTestId('week')).not.toContainText('Iron Wake 2');
    await fail();
    await expectLive(page);
});

test('an early launch confirmed live stays live when later server requests fail', async ({ page }) => {
    const fail = await openThenFail(page, [mainServer], [early], homeNow);
    await expectLive(page);
    await fail();
    await expectLive(page);
});
