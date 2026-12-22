import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { offlineServers, server } from './servers-fixtures';
import { openServers } from './setup';

const refused = 'Server control has been disabled by an admin. Nothing was sent';
const pbo = { name: 'NewOp.Altis.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('pbo') };

function heldDisabledState() {
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    return { release, handler: http.get(`${apiUrl}/gameservers/disabled`, async () => { await held; return HttpResponse.json(false); }) };
}

test('a disabled-state response that started before a lock event does not unlock control', async ({ page }) => {
    const state = heldDisabledState();
    const main = server(0, 'Main', { running: true, map: 'Chernarus', mission: 'kr_iron_wake_3' });
    const { calls, hubs } = await openServers(page, 'servers', { servers: [main], extra: [state.handler] }, '/operations/servers?server=server-main');
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    hubs.send('servers', 'ReceiveDisabledState', true);
    const answered = page.waitForResponse(response => response.url().endsWith('/gameservers/disabled'));
    state.release();
    await answered;
    const stop = page.getByRole('button', { name: 'Stop', exact: true });
    await expect(page.getByText('Server control has been disabled by an admin')).toBeVisible();
    await page.waitForTimeout(300);
    if (await stop.isEnabled()) await stop.click();
    await expect(stop).toBeDisabled();
    expect(calls.filter(call => call.path.includes('/stop'))).toEqual([]);
});

test('a mission file chosen after control locks is not uploaded', async ({ page }) => {
    const { calls, hubs } = await openServers(page, 'servers', { servers: offlineServers() });
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /Upload missions/ }).click();
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    hubs.send('servers', 'ReceiveDisabledState', true);
    await expect(page.getByRole('button', { name: /Upload missions/ })).toBeDisabled();
    await (await chooser).setFiles(pbo);
    await expect(page.getByText(refused)).toBeVisible();
    expect(calls.filter(call => call.path.includes('/missions/upload'))).toEqual([]);
});

test('a stop confirmation confirmed as the lock arrives sends no request', async ({ page }) => {
    const main = server(0, 'Main', { running: true, map: 'Chernarus', mission: 'kr_iron_wake_3', players: ['Pte.Ellingham.O'] });
    const { calls, hubs } = await openServers(page, 'servers', { servers: [main] }, '/operations/servers?server=server-main');
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Stop Main?');
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    await page.evaluate(() => {
        const dispatch = WebSocket.prototype.dispatchEvent;
        WebSocket.prototype.dispatchEvent = function (event) {
            const result = dispatch.call(this, event);
            if (event instanceof MessageEvent && String(event.data).includes('ReceiveDisabledState')) {
                document.querySelector<HTMLButtonElement>('[role=alertdialog] button.red')?.click();
            }
            return result;
        };
    });
    hubs.send('servers', 'ReceiveDisabledState', true);
    await expect(page.getByText(refused)).toBeVisible();
    expect(calls.filter(call => call.path.includes('/stop'))).toEqual([]);
});
