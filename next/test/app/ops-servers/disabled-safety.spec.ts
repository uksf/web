import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { offlineServers, server, serversHandlers } from './servers-fixtures';
import { openServers } from './setup';

const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

test('unknown control state blocks controls and offers retry', async ({ page }) => {
    const calls: string[] = [];
    await mockApi(page, { role: 'member', claims: { [roleClaim]: ['SERVERS'] }, extra: [
        http.get(`${apiUrl}/gameservers/disabled`, () => HttpResponse.json({ error: 'Unavailable' }, { status: 500 })),
        ...serversHandlers({ servers: offlineServers() }, [])
    ] });
    page.on('request', request => { if (request.method() === 'POST') calls.push(request.url()); });
    await page.goto('/operations/servers?server=server-quaternary');
    await expect(page.getByText('Server control state did not load')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Launch' })).toHaveCount(0);
    expect(calls.filter(url => url.includes('/gameservers/'))).toEqual([]);
});

test('an open stop confirmation closes when control locks and sends no request', async ({ page }) => {
    const main = server(0, 'Main', { running: true, map: 'Chernarus', mission: 'kr_iron_wake_3', players: ['Pte.Ellingham.O'] });
    const { calls, hubs } = await openServers(page, 'servers', { servers: [main] }, '/operations/servers?server=server-main');
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Stop Main?');
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    hubs.send('servers', 'ReceiveDisabledState', true);
    await expect(page.getByText('Server control has been disabled by an admin')).toBeVisible();
    if (await dialog.count()) await dialog.getByRole('button', { name: 'Stop server' }).click();
    await expect(dialog).toHaveCount(0);
    expect(calls.filter(call => call.path.includes('/stop'))).toEqual([]);
});

test('phone operations tabs keep a left scroll affordance', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openServers(page, 'admin');
    await expect(page.getByRole('navigation', { name: 'Operations' }).locator('.tfd.l')).toBeAttached();
});
