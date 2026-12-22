import { expect, test, type Page } from '@playwright/test';
import { adminApi, route } from './admin-mocks';
import { auditRows, basicRows, discordRows, errorRows, paged } from './log-fixtures';

const long = 'Mission file rejected because the headless client slot count is wrong '.repeat(8).trim();
const longRows = <T extends { message: string }>(rows: T[]) => paged(rows.map(row => ({ ...row, message: long })));

async function openLog(page: Page, path: string) {
    await adminApi(page, recorder => [
        route(recorder, 'get', '/logging/audit', longRows(auditRows)),
        route(recorder, 'get', '/logging/error', longRows(errorRows)),
        route(recorder, 'get', '/logging/basic', longRows(basicRows)),
        route(recorder, 'get', '/logging/discord', longRows(discordRows))
    ]);
    await page.goto(path);
}

for (const path of ['/admin/audit', '/admin/errors', '/admin/logs', '/admin/discord']) {
    for (const width of [640, 768, 1023, 1440]) {
        test(`${path} keeps closed rows on one 32px line for a long message at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await openLog(page, path);
            const row = page.locator('.lr.lrow').first();
            await expect(row).toBeVisible();
            const measured = await row.evaluate(element => {
                const message = element.lastElementChild!;
                const range = document.createRange();
                range.selectNodeContents(message);
                const text = range.getBoundingClientRect(), outer = element.getBoundingClientRect(), style = getComputedStyle(message);
                return {
                    height: outer.height, lines: new Set([...range.getClientRects()].map(rect => rect.top)).size, ellipsis: style.textOverflow, clip: style.overflowX,
                    above: text.top >= outer.top, below: text.bottom <= outer.bottom, scroll: element.scrollHeight <= element.clientHeight
                };
            });
            expect(measured).toEqual({ height: 32, lines: 1, ellipsis: 'ellipsis', clip: 'hidden', above: true, below: true, scroll: true });
        });
    }
}
