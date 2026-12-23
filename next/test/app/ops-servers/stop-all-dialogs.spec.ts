import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { runningServers } from './servers-fixtures';
import { openServers } from './setup';

const loaded = () => runningServers().map(item => item.status.running ? { ...item, status: { ...item.status, currentMissionSessionId: `session-${item.id}` } } : item);
const stopAll = (page: Page) => page.getByRole('button', { name: 'Stop all', exact: true });

for (const path of ['/gameservers', '/gameservers/disabled']) test(`the servers that were not stopped stay readable when GET ${path} then fails`, async ({ page }) => {
    let stopped = false;
    const reply = {
        stopped: [{ id: 'server-main', name: 'Main' }, { id: 'server-rc', name: 'RC' }],
        notStopped: [{ id: 'server-dev', name: 'Dev', reason: 'The server is still launching' }]
    };
    await openServers(page, 'admin', { servers: loaded(), extra: [
        http.post(`${apiUrl}/gameservers/stopall`, () => { stopped = true; return HttpResponse.json(reply); }),
        http.get(`${apiUrl}${path}`, () => stopped ? HttpResponse.json({ error: 'Down', statusCode: 500 }, { status: 500 }) : undefined)
    ] });
    await stopAll(page).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Stop 2 servers' }).click();
    await expect(page.getByRole('heading', { name: 'did not load' }).or(page.getByText('did not load')).first()).toBeAttached();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading')).toHaveText('1 server was not stopped');
    await expect(dialog.locator('.cbd')).toHaveText(['DevThe server is still launching', 'RC was also stopped']);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
});

test('the confirmation starts on Cancel, keeps the keyboard inside, and gives focus back', async ({ page }) => {
    const { requests } = await openServers(page, 'admin', { servers: loaded() });
    await stopAll(page).click();
    const dialog = page.getByRole('alertdialog', { name: 'Stop 2 servers?' });
    const cancel = dialog.getByRole('button', { name: 'Cancel' });
    const action = dialog.getByRole('button', { name: 'Stop 2 servers' });
    await expect(dialog).toHaveAccessibleDescription(/Main and Dev will save and shut down/);
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(action).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(action).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(stopAll(page)).toBeFocused();
    expect(requests).not.toContain('POST /gameservers/stopall');
});
