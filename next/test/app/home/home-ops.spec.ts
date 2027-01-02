import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { homeData, homeNow, ironWake1, ironWake2, liveIronWake2, liveNow, runningMain, scheduleHandlers } from './home-fixtures';

async function open(page: Page, now: Date, extra = homeData()) {
    await page.clock.setFixedTime(now);
    const mocked = await mockApi(page, { role: 'admin', extra });
    await page.goto('/home');
    return mocked;
}

test('the hero shows the next main op from the campaign missions with a countdown and the WARNO link', async ({ page }) => {
    const { calls } = await open(page, homeNow);
    const hero = page.getByTestId('hero');
    await expect(hero.locator('h1')).toHaveText('Iron Wake 2');
    await expect(hero.locator('.k').first()).toHaveText('Next main op · Operation Iron Wake');
    await expect(hero.locator('.meta span')).toHaveText(['Sat 7 Nov · 19:30', 'Altis', 'UKSF Main server']);
    await expect(page.getByTestId('countdown')).toHaveText(/2d 23h\s*until start/);
    expect(calls).toEqual(expect.arrayContaining(['GET /campaigns', 'GET /campaigns/c1/operations', 'GET /campaigns/c1/missions']));
    expect(calls).not.toContain('GET /campaigns/c0/missions');
    await hero.getByRole('link', { name: 'Read the WARNO' }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns\/c1\/operations\/o1\/missions\/m2\/warno$/);
});

test('a launched mission shows the live banner and the live hero', async ({ page }) => {
    await open(page, liveNow, [runningMain(), ...scheduleHandlers([ironWake1, liveIronWake2])]);
    const banner = page.getByRole('region', { name: 'Live operation' });
    await expect(banner).toContainText('Iron Wake 2 is live');
    await expect(banner).toContainText('Started 19:30 · 8 on TeamSpeak');
    await expect(banner.getByRole('link', { name: 'Join TeamSpeak' })).toHaveAttribute('href', 'ts3server://uk-sf.co.uk');
    await expect(page.getByTestId('hero').locator('.k').first()).toHaveText('Live now · Operation Iron Wake');
    await expect(page.getByTestId('countdown')).toHaveText(/Live\s*1h 12m in/);
});

test('with no main op to come the hero shows local time and links to past campaigns', async ({ page }) => {
    await open(page, homeNow, scheduleHandlers([ironWake1]));
    const hero = page.getByTestId('hero');
    await expect(hero.locator('.k')).toHaveText('No main op scheduled · Your local time');
    await expect(hero.locator('h1 time')).toHaveText('20:30:00');
    await expect(page.getByRole('region', { name: 'Live operation' })).toHaveCount(0);
    await hero.getByRole('link', { name: 'Past campaigns' }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns$/);
});

test('the week ahead lists this week from Monday with the main op on its day', async ({ page }) => {
    await open(page, homeNow, scheduleHandlers([ironWake1, ironWake2, { ...ironWake2, id: 'm3', title: 'Iron Wake 3', scheduledTime: '2026-11-14T19:30:00Z' }]));
    const week = page.getByTestId('week');
    await expect(week.locator('.tl .d')).toHaveText(['Mon 2', 'Tue 3', 'Wed 4', 'Thu 5', 'Fri 6', 'Sat 7', 'Sun 8']);
    await expect(week.locator('.tl.today .d')).toHaveText('Wed 4');
    await expect(week.locator('.tl:not(.empty)')).toHaveText(['Wed 4TrainingTraining · 19:30–22:00 UK', 'Sat 7Iron Wake 2Main op · 19:30']);
    await expect(week.locator('.tl.empty')).toHaveCount(5);
});

test('the hero and Action needed show placeholders until their data arrives', async ({ page }) => {
    let release = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    const held = [http.get(`${apiUrl}/campaigns`, async () => { await gate; return HttpResponse.json([]); }), http.get(`${apiUrl}/commandrequests`, async () => { await gate; return HttpResponse.json({ myRequests: [], otherRequests: [] }); })];
    await open(page, homeNow, [...held, ...homeData()]);
    await expect(page.getByTestId('hero').getByRole('status')).toHaveText('Loading operations');
    await expect(page.getByTestId('hero')).not.toContainText('Next main op');
    await expect(page.getByTestId('hero').locator('canvas[data-sand=home]')).toHaveAttribute('data-ready', '1');
    await expect(page.getByTestId('hero').locator('svg.app-ao')).toHaveCount(0);
    await expect(page.getByTestId('action-needed').locator('.skl')).toBeVisible();
    await expect(page.locator('.sk').getByTestId('week')).toHaveCount(1);
    release();
    await expect(page.getByTestId('hero').locator('.k')).toHaveText('No main op scheduled · Your local time');
    await expect(page.getByTestId('action-needed')).toContainText('Review 1 application');
    await expect(page.locator('.sk')).toHaveCount(0);
    await expect(page.getByTestId('week').locator('.tl.empty')).toHaveCount(6);
});

test('the week ahead and hero stay quiet when the campaigns fail to load', async ({ page }) => {
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect(page.getByTestId('hero').locator('.k')).toHaveText('Your local time');
    await expect(page.getByTestId('week')).toHaveCount(0);
});

test('the phone layout stacks action, hero, week, funding and community', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page, homeNow);
    const home = page.getByTestId('home');
    await expect(home.getByTestId('hero').locator('.k')).toHaveText('Next main op · 2d 23h');
    await expect(home.getByTestId('hero').locator('.meta').first()).toHaveText('Sat 7 Nov · 19:30 · Altis');
    await expect(home.getByTestId('week').locator('.wk')).toHaveText(['4WedTrainingTraining19:30–22:00 UK', '7SatIron Wake 2Main opWARNO issued19:30']);
    const order = await home.locator(':scope > *').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-testid')));
    expect(order).toEqual(['action-needed', 'hero', 'week', 'funding', 'discord', 'teamspeak']);
});

test('mission AO displays its objective and grid over main-op sand', async ({ page }) => {
    const ao = { name: 'OBJ KESTREL', x: 4521, y: 7783, radius: 500, terrain: 'Altis', worldSize: 30000, source: 0, grid: '4521 7783' };
    await open(page, homeNow, scheduleHandlers([{ ...ironWake2, ao }]));
    const hero = page.getByTestId('hero');
    await expect(hero.locator('canvas')).toHaveAttribute('data-tone', 'main');
    await expect(hero.locator('svg.app-ao')).toHaveAttribute('aria-label', 'Objective OBJ KESTREL, grid 4521 7783');
    await expect(hero.locator('svg.app-ao')).toContainText('GR 4521 7783');
    await expect(hero.locator('.meta span')).toHaveText(['Sat 7 Nov · 19:30', 'AO OBJ KESTREL, Altis', 'UKSF Main server']);
});

for (const source of [4, null]) {
    test(`no objective is shown for AO source ${source}`, async ({ page }) => {
        const ao = source === null ? null : { name: 'Terrain centre', x: 1, y: 2, radius: null, terrain: 'Altis', worldSize: 30000, source, grid: '0000' };
        await open(page, homeNow, scheduleHandlers([{ ...ironWake2, ao }]));
        await expect(page.getByTestId('hero').locator('h1')).toHaveText('Iron Wake 2');
        await expect(page.getByTestId('hero').locator('svg.app-ao')).toHaveCount(0);
        await expect(page.getByTestId('hero').locator('.meta span')).toHaveText(['Sat 7 Nov · 19:30', 'Altis', 'UKSF Main server']);
    });
}

test('authorised users see a standalone live server objective', async ({ page }) => {
    const server = { id: 's1', name: 'Training server', status: { running: true, startedAt: '2026-11-04T19:30:00Z', mission: 'CQB refresher', map: 'Altis', ao: { name: 'Training area', x: 1, y: 2, source: 0, grid: '1234' } } };
    await open(page, homeNow, [http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers: [server] })), ...scheduleHandlers([ironWake2])]);
    await expect(page.getByRole('region', { name: 'Live operation' })).toContainText('CQB refresher is live');
    await expect(page.getByTestId('hero').locator('svg.app-ao')).toHaveAttribute('aria-label', 'Objective Training area, grid 1234');
});

test('members do not request restricted game servers', async ({ page }) => {
    await page.clock.setFixedTime(homeNow);
    const { calls } = await mockApi(page, { role: 'member', extra: scheduleHandlers([ironWake2]) });
    await page.goto('/home');
    await expect(page.getByTestId('hero').locator('h1')).toHaveText('Iron Wake 2');
    expect(calls).not.toContain('GET /gameservers');
});

test('an objective without an API grid does not invent one', async ({ page }) => {
    const ao = { name: 'Kestrel Ridge', x: 1, y: 2, radius: null, terrain: 'Altis', worldSize: 30000, source: 1 };
    await open(page, homeNow, scheduleHandlers([{ ...ironWake2, ao }]));
    const marker = page.getByTestId('hero').locator('svg.app-ao');
    await expect(marker).toHaveAttribute('aria-label', 'Objective Kestrel Ridge');
    await expect(marker).not.toContainText('GR ');
});

test('the week uses UK dates even when viewed from another timezone', async ({ browser }) => {
    const context = await browser.newContext({ timezoneId: 'America/Los_Angeles' });
    const page = await context.newPage();
    await open(page, new Date('2026-12-04T00:30:00Z'), scheduleHandlers([ironWake2]));
    const week = page.getByTestId('week');
    await expect(week.locator('.tl.today')).toContainText('Fri 4');
    await expect(week.locator('.app-training')).toContainText('Wed 2');
    await context.close();
});
