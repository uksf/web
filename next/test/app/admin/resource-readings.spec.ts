import { expect, test, type Page } from '@playwright/test';
import { resourcesLive, runningServers } from './resource-fixtures';
import { adminApi, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';

type Servers = typeof runningServers;

const first = { ...resourcesLive.latest, alerts: [] };
const later = (seconds: number) => ({ ...first, at: new Date(Date.parse(first.at) + seconds * 1000).toISOString() });
const main = (headless: Servers[number]['headless']) => [{ ...runningServers[0], headless }];
const jarvisFirst = main([{ name: 'Jarvis', fps: 24 }, { name: 'Friday', fps: 47 }]);
const fridayFirst = main([{ name: 'Friday', fps: 47 }, { name: 'Jarvis', fps: 24 }]);

async function openLive(page: Page, servers: unknown[], width = 1440) {
    await page.setViewportSize({ width, height: 1000 });
    const live = { ...resourcesLive, samples: [first], latest: first, servers };
    const { hubs } = await adminApi(page, recorder => [route(recorder, 'get', '/resources/live', live), ...adminHandlers(recorder)]);
    await page.goto('/admin/resources');
    await expect.poll(() => hubs.connected('resources')).toBe(true);
    const fps = page.locator('.rc').filter({ hasText: 'Server FPS' });
    const tooltipAt = async (back: number) => {
        await fps.locator('.rc2').focus();
        for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowRight');
        for (let step = 0; step < back; step++) await page.keyboard.press('ArrowLeft');
        return fps.locator('.tt');
    };
    const sample = async (at: ReturnType<typeof later>) => {
        hubs.send('resources', 'ReceiveResourceSample', at);
        await expect(page.locator('.hb')).toContainText(`Updated ${at.at.slice(11, 19)}`);
    };
    return { hubs, fps, tooltipAt, sample };
}

const fpsCell = (page: Page, name: string) => page.locator('.am2 .r:not(.hd)').filter({ hasText: name }).locator(':scope > span').nth(2);

test('a reversed headless list joins each client by name within its server', async ({ page }) => {
    await openLive(page, fridayFirst);
    await expect(fpsCell(page, 'Jarvis')).toHaveText('24');
    await expect(fpsCell(page, 'Friday')).toHaveText('47');
});

test('an incomplete headless list leaves the missing client unknown', async ({ page }) => {
    await openLive(page, main([{ name: 'Friday', fps: 47 }]));
    await expect(fpsCell(page, 'Jarvis')).toHaveText('–');
    await expect(fpsCell(page, 'Friday')).toHaveText('47');
});

test('FPS chart lines follow the client name when the list order changes', async ({ page }) => {
    const { hubs, tooltipAt, sample } = await openLive(page, jarvisFirst);
    await sample(later(10));
    hubs.send('resources', 'ReceiveRunningServers', fridayFirst, undefined, later(10).at);
    const latest = await tooltipAt(0);
    await expect(latest).toContainText('Jarvis 24');
    await expect(latest).toContainText('Friday 47');
    const earlier = await tooltipAt(1);
    await expect(earlier).toContainText('Jarvis 24');
    await expect(earlier).toContainText('Friday 47');
});

test('two identical publications record two FPS points', async ({ page }) => {
    const { hubs, tooltipAt, sample } = await openLive(page, jarvisFirst);
    await sample(later(10));
    hubs.send('resources', 'ReceiveRunningServers', structuredClone(jarvisFirst), undefined, later(10).at);
    await expect(await tooltipAt(0)).toContainText('Main 41');
    await expect(await tooltipAt(1)).toContainText('Main 41');
});

test('a sample without a publication records no FPS point', async ({ page }) => {
    const { tooltipAt, sample } = await openLive(page, jarvisFirst);
    await sample(later(10));
    await expect(await tooltipAt(0)).toContainText('Main –');
    await expect(await tooltipAt(1)).toContainText('Main 41');
});

test('an expired selection clears the tooltip and keeps the slider in range', async ({ page }) => {
    const { hubs, fps, sample, tooltipAt } = await openLive(page, jarvisFirst);
    await sample(later(10));
    await expect(await tooltipAt(0)).toContainText(later(10).at.slice(11, 19));
    await sample(later(16 * 60));
    hubs.send('resources', 'ReceiveRunningServers', jarvisFirst, undefined, later(16 * 60).at);
    await expect(fps.getByRole('slider')).toBeVisible();
    await expect(fps.locator('.tt')).toHaveCount(0);
    await expect(fps.getByRole('slider')).toHaveAttribute('aria-valuenow', '0');
    await expect(fps.getByRole('slider')).not.toHaveAttribute('aria-valuetext');
});

test('an FPS series older than the live window drops out', async ({ page }) => {
    const dev = { id: 'srv-dev', name: 'Dev', fps: 30, aiCount: 5, mission: null, startedAt: null, headless: [] };
    const { hubs, fps, sample } = await openLive(page, [...jarvisFirst, dev]);
    await expect(fps.locator('.rck')).toContainText('Dev');
    await sample(later(16 * 60));
    hubs.send('resources', 'ReceiveRunningServers', jarvisFirst, undefined, later(16 * 60).at);
    await expect(fps.locator('.rck')).toContainText('Main');
    await expect(fps.locator('.rck')).not.toContainText('Dev');
});

test('desktop live charts follow the Resources board', async ({ page }) => {
    await openLive(page, jarvisFirst);
    await expect(page.locator('.rc .rch > b')).toHaveText(['Arma server load', 'Server FPS', 'AI units', 'Host CPU', 'Memory used (GiB)', 'Network (MiB/s)']);
});

test('phone live charts and server rows follow the phone Resources board', async ({ page }) => {
    await openLive(page, jarvisFirst, 375);
    await expect(page.locator('.rc .rch > b')).toHaveText(['Arma server load', 'Server FPS', 'Host CPU', 'Memory used (GiB)']);
    await expect(page.locator('.rc').filter({ hasText: 'Memory used' }).locator('.rck')).toHaveText('');
    await expect(page.locator('.psv').first().locator('.psk')).toHaveText('FPS 41AI 182CPU 3.21 cores9.8 GiB');
});
