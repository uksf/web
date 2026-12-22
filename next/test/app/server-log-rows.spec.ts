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
        expect((await last.boundingBox())?.height, 'opened line grows past 32px').toBeGreaterThan(32);
    });
}

test('an opened server log line stays inside the log when search steps to it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const markerText = `INFO: marker ${'alpha '.repeat(30)}reload`;
    const rows = Array.from({ length: 80 }, (_, index) => index === 9 ? markerText : `INFO: tick ${index}`);
    const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
    await expect.poll(async () => {
        hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', rows, 0, true);
        return page.getByTestId('log-lines').locator('.lrow').count();
    }).toBeGreaterThan(5);
    const log = page.getByTestId('log-lines');
    await log.evaluate(element => { element.scrollTop = 0; });
    const marker = log.getByText('marker alpha', { exact: false });
    await expect(marker).toBeVisible();
    await marker.click();
    await expect(log.locator('.lrow.op')).toBeVisible();
    expect((await log.locator('.lrow.op').boundingBox())?.height).toBeGreaterThan(32);
    await log.evaluate(element => { element.scrollTop = element.scrollHeight; });
    await page.getByRole('textbox', { name: 'Search the log' }).fill('marker');
    await page.getByRole('button', { name: 'Next match' }).click();
    const opened = log.locator('.lrow.op');
    await expect(opened).toBeVisible();
    const box = await opened.locator('span').first().boundingBox();
    const logBox = await log.boundingBox();
    expect(box && logBox && box.y >= logBox.y - 1 && box.y + box.height <= logBox.y + logBox.height + 1, `span at ${box?.y} is outside the log ${logBox?.y}+${logBox?.height}`).toBe(true);
});
