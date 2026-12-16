import { expect, test, type Page } from '@playwright/test';
import { mockApi } from '../mock-api';
import { fixedNow, serversHandlers, type Call } from './servers-fixtures';
import { openServers } from './setup';

const separator = '\u001e';
const lines = ['10:00:00 alpha one', '10:00:01 ERROR: alpha fault', '10:00:02 alpha three', '10:00:03 alpha four', '10:00:04 alpha five', '10:00:05 INFO: tick'];

async function feed(page: Page, send: () => void, text: string) {
    await expect.poll(async () => { send(); return page.getByTestId('log-lines').getByText(text).count(); }).toBeGreaterThan(0);
}

test('a rejected log subscription shows a failure and retry recovers it', async ({ page }) => {
    const calls: Call[] = [];
    await page.clock.setFixedTime(fixedNow);
    await mockApi(page, { role: 'admin', extra: serversHandlers({}, calls) });
    let subscribes = 0;
    await page.routeWebSocket(url => url.pathname.startsWith('/hub/servers'), socket => {
        socket.onMessage(message => {
            for (const frame of String(message).split(separator).filter(Boolean)) {
                const data = JSON.parse(frame) as { protocol?: string; type?: number; invocationId?: string; target?: string };
                if (data.protocol) { socket.send(`{}${separator}`); continue; }
                if (data.type !== 1 || !data.invocationId) continue;
                if (data.target === 'SubscribeToLog') subscribes += 1;
                if (data.target === 'SubscribeToLog' && subscribes === 1) { socket.send(`${JSON.stringify({ type: 3, invocationId: data.invocationId, error: 'Log unavailable' })}${separator}`); continue; }
                socket.send(`${JSON.stringify({ type: 3, invocationId: data.invocationId, result: null })}${separator}`);
                if (data.target === 'SubscribeToLog') socket.send(`${JSON.stringify({ type: 1, target: 'ReceiveLogContent', arguments: ['server-main', 'Server', lines, 0, true] })}${separator}`);
            }
        });
    });
    await page.goto('/operations/servers?log=server-main');
    const log = page.getByTestId('log-lines');
    await expect(log.getByRole('alert')).toContainText('The log did not load');
    await expect(log.getByText('Loading the log')).toHaveCount(0);
    await log.getByRole('button', { name: 'Try again' }).click();
    await expect(log).toContainText('alpha three');
    await expect(log.getByRole('alert')).toHaveCount(0);
});

test('a log link keeps its source and keyboard users can copy it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main&source=HC1&line=3');
    await expect(page.getByRole('radio', { name: 'HC1' })).toHaveAttribute('aria-checked', 'true');
    await feed(page, () => hubs.send('servers', 'ReceiveLogContent', 'server-main', 'HC1', lines, 0, true), 'alpha three');
    await page.getByRole('button', { name: 'Line 2 actions' }).focus();
    await page.keyboard.press('Space');
    await page.getByRole('button', { name: 'Copy link' }).focus();
    await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/operations\/servers\?log=server-main&source=HC1&line=2$/);
});

test('an unknown log source falls back to the server log', async ({ page }) => {
    await openServers(page, 'admin', {}, '/operations/servers?log=server-main&source=HC9');
    await expect(page.getByRole('radio', { name: 'Server' })).toHaveAttribute('aria-checked', 'true');
});

test('the search counter follows the matching rows when a filter narrows them', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
    await feed(page, () => hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', lines, 0, true), 'alpha three');
    await page.getByLabel('Search the log').fill('alpha');
    for (let step = 0; step < 4; step += 1) await page.getByRole('button', { name: 'Next match' }).click();
    await expect(page.locator('.lgt .cnt')).toHaveText('5 of 5');
    await page.getByRole('button', { name: 'Level' }).click();
    await page.getByRole('menuitemcheckbox', { name: /error/ }).click();
    await expect(page.locator('.lgt .cnt')).toHaveText('1 of 1');
    await expect(page.getByTestId('log-lines').locator('.cur')).toContainText('alpha fault');
});

test('the phone Times control shows and hides timestamps', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
    await feed(page, () => hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', lines, 0, true), 'alpha three');
    const stamp = page.getByTestId('log-lines').getByText('10:00:02', { exact: true });
    await expect(stamp).toHaveCount(0);
    await page.getByRole('button', { name: /Times/ }).click();
    await expect(stamp).toBeVisible();
    await page.getByRole('button', { name: /Times/ }).click();
    await expect(stamp).toHaveCount(0);
});
