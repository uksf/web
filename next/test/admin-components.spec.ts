import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('resources range chips and recorded run picker update the selection', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/admin/resources', 1440, 2060, false);
    await page.locator('.chs button', { hasText: 'Last 4 h' }).click();
    await expect(page.locator('.chs button[aria-pressed="true"]')).toHaveText('Last 4 h');
    await page.locator('.rb [role="combobox"]').click();
    await page.locator('[role="option"]', { hasText: 'Op · 5 Dec, 18:58' }).click();
    await expect(page.locator('.rb [role="combobox"] .f')).toHaveText('Op · 5 Dec, 18:58');
    await context.close();
});

test('hovering a resources chart shows that moment on every chart', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/admin/resources', 1440, 2060, false);
    await expect(page.locator('.rc2 .tt')).toHaveCount(0);
    const chart = page.locator('.rc2').first();
    const box = (await chart.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 40);
    await expect(page.locator('.rc2 .tt')).toHaveCount(6);
    await expect(page.locator('.rc2 .tt .tm').first()).toHaveText('20:06:50');
    await page.mouse.move(box.x + box.width / 2, box.y - 200);
    await expect(page.locator('.rc2 .tt')).toHaveCount(0);
    await context.close();
});

test('op view alerts select and the moment panel closes', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/admin/resources/op', 1440, 2200, false);
    await page.getByRole('button', { name: 'VM arc: VM CPU high' }).click();
    await expect(page.locator('.trk .ev.on')).toHaveAttribute('aria-label', 'VM arc: VM CPU high');
    await page.locator('.ph3 .lk').click();
    await expect(page.locator('.ph3')).toHaveCount(0);
    await context.close();
});
