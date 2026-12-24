import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { players, runningServers, server, type Call, type MockServer } from './servers-fixtures';
import { openServers } from './setup';

const withMission = (item: MockServer): MockServer => ({ ...item, status: { ...item.status, currentMissionSessionId: `session-${item.id}` } });
const loaded = () => runningServers().map(item => item.status.running ? withMission(item) : item);
const stopAllReply = (reply: () => Response, sent: Call[]) => http.post(`${apiUrl}/gameservers/stopall`, async ({ request }) => {
    sent.push({ method: 'POST', path: '/gameservers/stopall', body: await request.json() });
    return reply();
});
const stopAll = (page: Page) => page.getByRole('button', { name: 'Stop all' });
const bothStopped = { stopped: [{ id: 'server-main', name: 'Main' }, { id: 'server-dev', name: 'Dev' }], notStopped: [] };

test('Stop all names the servers it will stop, and sends only after the confirmation', async ({ page }) => {
    const sent: Call[] = [];
    const { requests } = await openServers(page, 'admin', { servers: loaded(), extra: [stopAllReply(() => HttpResponse.json(bothStopped), sent)] });
    await stopAll(page).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('heading')).toHaveText('Stop 2 servers?');
    await expect(dialog.locator('.cbd')).toHaveText('Main and Dev will save and shut down24 players are still on Main and will be disconnected');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent).toEqual([]);
    await stopAll(page).click();
    const reads = requests.filter(item => item === 'GET /gameservers').length;
    await dialog.getByRole('button', { name: 'Stop 2 servers' }).click();
    await expect.poll(() => sent).toEqual([{ method: 'POST', path: '/gameservers/stopall', body: { confirm: true } }]);
    await expect.poll(() => requests.filter(item => item === 'GET /gameservers').length).toBeGreaterThan(reads);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Stop all is absent when no running server has a mission loaded', async ({ page }) => {
    await openServers(page, 'admin');
    await expect(page.getByRole('button', { name: /Upload missions/ })).toBeVisible();
    await expect(stopAll(page)).toHaveCount(0);
});

test('a single server is named in the title and the action', async ({ page }) => {
    await openServers(page, 'admin', { servers: [withMission(server(0, 'Main', { running: true, players: players.slice(0, 1) }))] });
    await stopAll(page).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('heading')).toHaveText('Stop Main?');
    await expect(dialog.locator('.cbd')).toHaveText('Main will save and shut down1 player is still on Main and will be disconnected');
    await expect(dialog.getByRole('button', { name: 'Stop server' })).toBeVisible();
});

test('players on more than one server are counted for each server', async ({ page }) => {
    const servers = [withMission(server(0, 'Main', { running: true, players: players.slice(0, 3) })), withMission(server(1, 'Dev', { running: true, players: players.slice(0, 1) }))];
    await openServers(page, 'admin', { servers });
    await stopAll(page).click();
    await expect(page.getByRole('alertdialog')).toContainText('3 players on Main and 1 player on Dev will be disconnected');
});

test('each server that was not stopped is listed with its reason', async ({ page }) => {
    const notStopped = [{ id: 'server-secondary', name: 'Secondary', reason: 'The server is still launching' }, { id: 'server-tertiary', name: 'Tertiary', reason: 'The server is already stopping' }];
    await openServers(page, 'admin', { servers: loaded(), extra: [stopAllReply(() => HttpResponse.json({ ...bothStopped, notStopped }), [])] });
    await stopAll(page).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Stop 2 servers' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading')).toHaveText('2 servers were not stopped');
    await expect(dialog.locator('.cbd')).toHaveText(['SecondaryThe server is still launching', 'TertiaryThe server is already stopping']);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
});

test('a server that the confirmation did not name is reported when it was stopped too', async ({ page }) => {
    const stopped = [...bothStopped.stopped, { id: 'server-rc', name: 'RC' }];
    await openServers(page, 'admin', { servers: loaded(), extra: [stopAllReply(() => HttpResponse.json({ stopped, notStopped: [] }), [])] });
    await stopAll(page).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Stop 2 servers' }).click();
    await expect(page.getByRole('dialog', { name: 'RC was also stopped' }).locator('.qic')).toHaveClass('qic amber');
});

test('a failed request shows the error from the API and Stop all can be used again', async ({ page }) => {
    await openServers(page, 'admin', { servers: loaded(), extra: [stopAllReply(() => HttpResponse.json({ error: 'Stop all is unavailable', statusCode: 500 }, { status: 500 }), [])] });
    await stopAll(page).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Stop 2 servers' }).click();
    await expect(page.getByText('Stop all is unavailable')).toBeVisible();
    await expect(stopAll(page)).toBeEnabled();
});

test('Stop all is disabled while an admin has locked server control', async ({ page }) => {
    await openServers(page, 'servers', { servers: loaded(), disabled: true });
    await expect(stopAll(page)).toBeDisabled();
});

test('the phone page offers Stop all, and a long refusal list keeps Close on screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 560 });
    const reason = 'The server did not answer the shutdown command in time. The API will try again if the server does not start stopping.';
    const notStopped = Array.from({ length: 9 }, (_, index) => ({ id: `s${index}`, name: `Server ${index}`, reason }));
    await openServers(page, 'admin', { servers: loaded(), extra: [stopAllReply(() => HttpResponse.json({ stopped: [], notStopped }), [])] });
    await stopAll(page).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Stop 2 servers' }).click();
    const close = page.getByRole('dialog').getByRole('button', { name: 'Close' });
    await expect(close).toBeVisible();
    const box = await close.boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(560);
    await close.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const width of [640, 768, 899, 900, 1023]) test(`the server toolbar stays inside the page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openServers(page, 'admin', { servers: loaded() });
    const panel = await page.locator('.ops-servers .pn.sl8, .ops-servers .pd4, .ops-servers .rel').first().boundingBox();
    const upload = await page.getByRole('button', { name: 'Upload missions' }).boundingBox();
    const control = await page.getByRole('switch', { name: 'Server control' }).boundingBox();
    expect(upload!.x + upload!.width).toBeLessThanOrEqual(panel!.x + panel!.width + 0.5);
    expect(control!.height).toBeLessThan(30);
    await page.screenshot({ path: test.info().outputPath(`toolbar-${width}.png`) });
});
