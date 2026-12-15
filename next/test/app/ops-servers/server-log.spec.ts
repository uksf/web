import { expect, test, type Page } from '@playwright/test';
import { openServers } from './setup';

const lines = Array.from({ length: 400 }, (_, index) => `${String(index).padStart(4, '0')} ${index % 40 === 0 ? 'ERROR: Fault in the log' : 'INFO: tick'}`);

async function logBox(page: Page) {
    const log = page.getByTestId('log-lines');
    const minimap = page.locator('.mm');
    await expect.poll(async () => log.evaluate(element => element.scrollHeight - element.clientHeight)).toBeGreaterThan(40);
    await expect(minimap).toBeVisible();
    const viewport = page.viewportSize();
    const body = await page.locator('.lgb').boundingBox();
    const map = await minimap.boundingBox();
    expect(viewport && body && map && map.width >= 8 && map.height > 80 && map.height < viewport.height && Math.abs(map.height - body.height) < 8).toBe(true);
    expect(map && viewport && map.y >= 0 && map.y < viewport.height - 40).toBe(true);
    await log.evaluate(element => { element.scrollTop = 0; element.dispatchEvent(new Event('scroll', { bubbles: true })); });
    await expect.poll(() => log.evaluate(element => element.scrollTop)).toBe(0);
    await expect(log).toContainText('0000');
}

test('the server log scrolls inside the view and shows its minimap', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
    await expect.poll(async () => { hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', lines, 0, true); return page.getByTestId('log-lines').locator('div i').count(); }).toBeGreaterThan(10);
    await logBox(page);
});

test('the phone server log scrolls and shows its minimap', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
    await expect.poll(async () => { hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', lines, 0, true); return page.getByTestId('log-lines').locator('div i').count(); }).toBeGreaterThan(10);
    await logBox(page);
});
