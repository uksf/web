import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { failedLaunch, fixedNow, launchWarnings, offlineServers, runningServers, server, serversHandlers } from './servers-fixtures';
import { openServers } from './setup';

const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
const killTargets = [
    { processId: 4101, startedAt: '2026-12-12T18:00:00.000Z', bootId: 'boot-a', startTicks: 8101 },
    { processId: 4102, startedAt: '2026-12-12T18:00:01.000Z', bootId: 'boot-a', startTicks: 8102 },
    { processId: 4103, startedAt: '2026-12-12T18:00:02.000Z', bootId: 'boot-a', startTicks: 8103 }
];
const staleKill = { error: 'The running Arma processes differ from the ones you confirmed. Reload the page and confirm again', statusCode: 400, detailCode: 0, validation: { reports: [] } };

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
    await expect(page.getByRole('alertdialog', { name: 'Kill Tertiary while it saves?' })).toContainText('Persistence data that has not reached the API is lost');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Kill server anyway' }).click();
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/gameservers/server-tertiary/kill?confirmDataLoss=true', body: null }]);
});

test('kill sends the process from when the dialog opened', async ({ page }) => {
    const seen = { processId: 111, startedAt: '2026-01-02T03:04:05.000Z', bootId: 'boot-seen', startTicks: 10 };
    const slow = server(3, 'Tertiary', { running: true, stopPhase: 2, killAllowedAt: new Date('2026-12-12T19:59:00Z').toISOString() }, { serverProcess: seen });
    const { calls, hubs } = await openServers(page, 'admin', { servers: [slow] });
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    await page.getByTestId('server-detail').getByRole('button', { name: 'Kill' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Kill Tertiary while it saves?' })).toContainText('Persistence data that has not reached the API is lost');
    hubs.send('servers', 'ReceiveServerUpdate', {
        server: { ...slow, serverProcess: { processId: 222, startedAt: '2026-01-02T03:05:00.000Z', bootId: 'boot-now', startTicks: 20 } },
        instanceCount: 1
    });
    await page.getByRole('alertdialog').getByRole('button', { name: 'Kill server anyway' }).click();
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/gameservers/server-tertiary/kill?confirmDataLoss=true', body: seen }]);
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

test('kill all confirms the server snapshot and posts that snapshot', async ({ page }) => {
    const { calls, requests } = await openServers(page, 'admin', { extra: [http.get(`${apiUrl}/gameservers/killall`, () => HttpResponse.json(killTargets))] });
    await page.getByRole('button', { name: /Kill \d+ Arma/ }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Process 4101');
    await expect(dialog).toContainText('Process 4102');
    await expect(dialog).toContainText('Process 4103');
    await expect(dialog).toContainText('Tertiary is still saving');
    await dialog.getByRole('button', { name: 'Kill 3 instances' }).click();
    await expect.poll(() => calls.filter(call => call.path.includes('killall'))).toEqual([{ method: 'POST', path: '/gameservers/killall?confirmDataLoss=true', body: killTargets }]);
    expect(requests).toContain('GET /gameservers/killall');
});

test('a stale kill-all confirmation asks again with the new snapshot', async ({ page }) => {
    const first = [killTargets[0]];
    const next = [{ processId: 4109, startedAt: '2026-12-12T18:05:00.000Z', bootId: 'boot-b', startTicks: 9 }];
    const posted: unknown[] = [];
    let reads = 0;
    await openServers(page, 'admin', { extra: [
        http.get(`${apiUrl}/gameservers/killall`, () => HttpResponse.json(reads++ === 0 ? first : next)),
        http.post(`${apiUrl}/gameservers/killall`, async ({ request }) => {
            posted.push(await request.json());
            return posted.length === 1 ? HttpResponse.json(staleKill, { status: 400 }) : HttpResponse.json(null);
        })
    ] });
    await page.getByRole('button', { name: /Kill \d+ Arma/ }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Process 4101');
    await dialog.getByRole('button', { name: 'Kill 1 instances' }).click();
    await expect(dialog).toContainText('Process 4109');
    await dialog.getByRole('button', { name: 'Kill 1 instances' }).click();
    await expect.poll(() => posted).toEqual([first, next]);
});

test('an admin who is not a superadmin cannot kill all instances', async ({ page }) => {
    await page.clock.setFixedTime(fixedNow);
    await mockApi(page, { role: 'member', claims: { [roleClaim]: ['ADMIN', 'SERVERS'] }, extra: serversHandlers({}, []) });
    await page.goto('/operations/servers');
    await expect(page.getByTestId('server-detail')).toContainText('Main');
    await expect(page.getByRole('button', { name: /Kill \d+ Arma/ })).toHaveCount(0);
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
