import { expect, test } from '@playwright/test';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';

const stacked: [string, number, string][] = [
    ['/admin/backups', 1366, '.en'],
    ['/admin/backups', 375, '.en'],
    ['/admin/channels', 1366, '.cla'],
    ['/admin/resources', 375, '.pli'],
    ['/command/requests', 375, 'button.lrow'],
    ['/command/members', 1366, '.mBt'],
    ['/modpack/releases', 375, '.prow'],
    ['/modpack/builds-dev', 375, '.prow'],
    ['/modpack/builds-rc', 375, '.prow'],
    ['/modpack/workshop', 375, '.pwk'],
    ['/recruitment/tom', 1366, '.rvt'],
    ['/recruitment/tom', 375, '.rvt']
];

for (const [path, width, selector] of stacked) {
    test(`${path} rows fill the row width with each line at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 768 });
        await mockApi(page, { role: 'admin', extra: sweepHandlers() });
        await page.goto(path);
        const row = page.locator(selector).first();
        await expect(row).toBeVisible();
        const short = await row.evaluate(element => {
            const style = getComputedStyle(element);
            const inner = element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
            return [...element.children].filter(child => Math.abs(child.getBoundingClientRect().width - inner) > 1).map(child => `${child.tagName} ${child.className} is ${child.getBoundingClientRect().width}px in ${inner}px`);
        });
        expect(short).toEqual([]);
    });
}

test('/command/units name buttons are at least 24px high', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    await page.goto('/command/units');
    const button = page.locator('.u7n > .nb').first();
    await expect(button).toBeVisible();
    await expect(page.locator('.sk')).toHaveCount(0);
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(24);
});
