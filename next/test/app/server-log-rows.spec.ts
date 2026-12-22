import { expect, test } from '@playwright/test';
import { openServers } from './ops-servers/setup';

const words = 'reload weapon '.repeat(40).trim();
const lines = Array.from({ length: 300 }, (_, index) => index === 299 ? `INFO: last ${words}` : `INFO: tick ${index}`);

for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    test(`a long server log scrolls to its last line, and a chosen line shows all its text at ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
        await expect.poll(async () => {
            hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', lines, 0, true);
            return page.getByTestId('log-lines').locator('div i').count();
        }).toBeGreaterThan(10);
        const log = page.getByTestId('log-lines');
        const height = await log.evaluate(element => element.scrollHeight);
        expect(height, `scroll height ${height}`).toBeGreaterThanOrEqual(300 * 32);
        expect(height, `scroll height ${height}`).toBeLessThan(300 * 32 + 40);
        await log.evaluate(element => { element.scrollTop = element.scrollHeight; });
        const last = log.locator('div', { hasText: 'INFO: last' });
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport();
        expect((await last.boundingBox())?.height).toBe(32);
        await last.locator('span').first().click();
        const text = await last.locator(':scope > span').evaluate(element => ({ shown: element.clientWidth, full: element.scrollWidth }));
        expect(text.full, `line shows ${text.shown}px of ${text.full}px`).toBeLessThanOrEqual(text.shown + 1);
    });
}
