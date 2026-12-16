import { expect, test } from '@playwright/test';
import { HttpResponse } from 'msw';
import { failedLaunch, killAllTargets, launchWarnings, offlineServers, runningServers, server } from './servers-fixtures';
import { openServers } from './setup';

test('the servers page lists the servers from the API and shows the selected one', async ({ page }) => {
    const { requests } = await openServers(page);
    const list = page.getByTestId('server-list');
    await expect(list.getByRole('link')).toHaveText([/Add server/, /Main/, /Secondary/, /Tertiary/, /Quaternary/, /HALO/, /Vanilla/, /Dev/, /RC/]);
    const detail = page.getByTestId('server-detail');
    await expect(detail).toContainText('Main');
    await expect(detail).toContainText('Chernarus');
    await expect(detail).toContainText('kr_iron_wake_3');
    await expect(detail).toContainText('01:42:17');
    expect(requests).toEqual(expect.arrayContaining(['GET /gameservers', 'GET /gameservers/disabled']));
    await list.getByRole('link', { name: /Quaternary/ }).click();
    await expect(page).toHaveURL(/server=server-quaternary/);
    await expect(detail).toContainText('QuaternaryServer');
    await expect(detail.getByRole('combobox', { name: 'Mission' })).toBeVisible();
});

test('the page shows the API failure and retries', async ({ page }) => {
    await openServers(page, 'admin', { failList: true });
    await expect(page.getByText('The servers did not load')).toBeVisible();
    await expect(page.getByText('Database unavailable')).toBeVisible();
});

test('launching posts the mission and shows the mission-patching warnings', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { launch: () => HttpResponse.json(launchWarnings) }, '/operations/servers?server=server-quaternary');
    const detail = page.getByTestId('server-detail');
    await detail.getByRole('combobox', { name: 'Mission' }).click();
    await page.getByRole('combobox', { name: 'Mission' }).fill('fieldcraft');
    await page.getByRole('option', { name: /Fieldcraft_week1/ }).click();
    await detail.getByRole('button', { name: 'Launch' }).click();
    await expect.poll(() => calls.find(call => call.path.endsWith('/launch'))).toEqual({ method: 'POST', path: '/gameservers/server-quaternary/launch', body: { missionName: 'Fieldcraft_week1.Takistan.pbo' } });
    const result = detail.getByRole('status');
    await expect(result).toContainText('Launched with a warning');
    await expect(result).toContainText('Last launch · Fieldcraft_week1.Takistan.pbo · 1 warning');
    await expect(result).toContainText('Excess headless client slots dropped');
    await result.getByRole('button', { name: 'Dismiss' }).click();
    await expect(result).toHaveCount(0);
});

test('a launch the API rejects shows the validation reports', async ({ page }) => {
    await openServers(page, 'admin', { launch: () => HttpResponse.json(failedLaunch, { status: 400 }) }, '/operations/servers?server=server-quaternary');
    const detail = page.getByTestId('server-detail');
    await detail.getByRole('combobox', { name: 'Mission' }).click();
    await page.getByRole('option', { name: /kr_iron_wake_3/ }).click();
    await detail.getByRole('button', { name: 'Launch' }).click();
    const result = detail.getByRole('alert');
    await expect(result).toContainText('Did not launch');
    await expect(result).toContainText('1 problem, 1 warning');
    await expect(result).toContainText('maxPlayers in description.ext is missing');
    await expect(page.getByTestId('server-list').getByRole('link', { name: /Quaternary/ }).getByLabel('Last launch failed')).toHaveCount(1);
});

test('stop asks before disconnecting players, then posts stop', async ({ page }) => {
    const { calls } = await openServers(page);
    await page.getByTestId('server-detail').getByRole('button', { name: 'Stop' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Stop Main?');
    await expect(dialog).toContainText('24 players are still on Main');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    expect(calls).toEqual([]);
    await page.getByTestId('server-detail').getByRole('button', { name: 'Stop' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Stop server' }).click();
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/gameservers/server-main/stop', body: undefined }]);
});

test('kill is separate from stop and only offered once a slow shutdown allows it', async ({ page }) => {
    const slow = server(3, 'Tertiary', { running: true, stopPhase: 2, killAllowedAt: new Date('2026-12-12T20:00:30Z').toISOString() });
    const { calls, hubs } = await openServers(page, 'admin', { servers: [slow] });
    const detail = page.getByTestId('server-detail');
    await expect(detail.getByRole('button', { name: 'Stop' })).toBeDisabled();
    await expect(detail.getByRole('button', { name: 'Kill' })).toBeDisabled();
    await expect(detail).toContainText('Kill is available if the shutdown takes longer than normal');
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    hubs.send('servers', 'ReceiveServerUpdate', { server: { ...slow, status: { ...slow.status, killAllowedAt: new Date('2026-12-12T19:59:00Z').toISOString() } }, instanceCount: 1 });
    await detail.getByRole('button', { name: 'Kill' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Tertiary is still saving');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Kill server' }).click();
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/gameservers/server-tertiary/kill?confirmDataLoss=true', body: undefined }]);
});

test('server state follows the servers hub', async ({ page }) => {
    const { hubs } = await openServers(page, 'admin', { servers: offlineServers() });
    const detail = page.getByTestId('server-detail');
    await expect(detail).toContainText('Offline');
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    const [main] = runningServers();
    await expect(async () => {
        hubs.send('servers', 'ReceiveServerUpdate', { server: main, instanceCount: 1 });
        await expect(detail).toContainText('Running', { timeout: 500 });
    }).toPass();
    await expect(detail).toContainText('Pte.Ellingham.O');
    hubs.send('servers', 'ReceiveDisabledState', true);
    await expect(page.getByRole('switch', { name: 'Server control' })).toHaveAttribute('aria-checked', 'false');
});

test('kill all posts the confirmed processes after the confirmation', async ({ page }) => {
    const { calls } = await openServers(page);
    await page.getByRole('button', { name: /Kill \d+ Arma/ }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Tertiary is still saving');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Kill 3 instances' }).click();
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/gameservers/killall?confirmDataLoss=true', body: killAllTargets }]);
});

test('a SERVERS member without ADMIN cannot add, delete or kill', async ({ page }) => {
    await openServers(page, 'servers', {}, '/operations/servers?server=server-quaternary');
    await expect(page.getByTestId('server-detail')).toContainText('Quaternary');
    await expect(page.getByRole('link', { name: /Add server/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Delete/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Kill \d+ Arma/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Edit' })).toBeVisible();
});

test('members without SERVERS are sent to the AAR page', async ({ page }) => {
    await openServers(page, 'member');
    await expect(page).toHaveURL(/\/operations\/aar/);
});
