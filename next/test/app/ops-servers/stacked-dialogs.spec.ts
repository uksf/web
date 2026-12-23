import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { missions, runningServers } from './servers-fixtures';
import { openServers } from './setup';

const loaded = () => runningServers().map(item => item.status.running ? { ...item, status: { ...item.status, currentMissionSessionId: `session-${item.id}` } } : item);
const refusal = { stopped: [], notStopped: [{ id: 'server-dev', name: 'Dev', reason: 'The server is still launching' }] };
const refused = (page: Page) => page.getByRole('dialog', { name: '1 server was not stopped' });

async function confirmStopAll(page: Page) {
    await page.getByRole('button', { name: 'Stop all', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Stop 2 servers' }).click();
}

test('a refusal that arrives over a stop confirmation takes the keys, then hands them back', async ({ page }) => {
    const reply = Promise.withResolvers<void>();
    await openServers(page, 'admin', { servers: loaded(), extra: [
        http.post(`${apiUrl}/gameservers/stopall`, async () => { await reply.promise; return HttpResponse.json(refusal); })
    ] }, '/operations/servers?server=server-main');
    await confirmStopAll(page);
    await page.getByTestId('server-detail').getByRole('button', { name: 'Stop', exact: true }).click();
    const stop = page.getByRole('alertdialog');
    await expect(stop.getByRole('button', { name: 'Cancel' })).toBeFocused();
    reply.resolve();
    await expect(refused(page).getByRole('button', { name: 'Close' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(refused(page).getByRole('button', { name: 'Close' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(refused(page)).toHaveCount(0);
    await expect(stop.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(stop.getByRole('button', { name: 'Stop server' })).toBeFocused();
});

test('an upload report over the refusals closes alone and leaves them readable', async ({ page }) => {
    const reply = Promise.withResolvers<void>();
    await openServers(page, 'admin', { servers: loaded(), extra: [
        http.post(`${apiUrl}/gameservers/stopall`, () => HttpResponse.json(refusal)),
        http.post(`${apiUrl}/missions/upload`, async () => { await reply.promise; return HttpResponse.json({ missions, missionReports: [{ mission: 'NewOp.Altis.pbo', reports: [] }] }); })
    ] });
    await page.getByLabel('Mission files').setInputFiles({ name: 'NewOp.Altis.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('pbo') });
    await confirmStopAll(page);
    await expect(refused(page)).toBeVisible();
    reply.resolve();
    const report = page.getByRole('dialog', { name: 'Uploaded NewOp.Altis.pbo' });
    await expect(report.getByRole('button', { name: 'OK' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(report).toHaveCount(0);
    await expect(refused(page)).toContainText('The server is still launching');
    await page.keyboard.press('Escape');
    await expect(refused(page)).toHaveCount(0);
});
