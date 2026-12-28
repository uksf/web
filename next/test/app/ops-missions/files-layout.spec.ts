import { expect, test, type Locator } from '@playwright/test';
import { mockApi } from '../mock-api';
import { opsData, opsHandlers } from './handlers';

const left = async (locator: Locator) => Math.round((await locator.boundingBox())!.x);

test('grouped files at tablet width keep each header over its own column', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/missions?group=map');
    await page.locator('.fh3', { hasText: 'Altis' }).click();
    const table = page.locator('.gp3').first();
    const header = table.locator('.tr.th');
    const row = table.getByTestId('file-row').first();
    const date = row.locator('.mono');
    await expect(date).toBeVisible();
    expect(await left(header.getByRole('button', { name: /Uploaded/ }))).toBe(await left(date));
    expect(await left(header.getByText('Last played'))).toBe(await left(row.locator('> :nth-last-child(2)')));
    const actions = row.locator('.acts3');
    expect(await left(header.locator('> :last-child'))).toBe(await left(actions));
    const box = (await actions.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(1024);
});

test('the last file of an open map group has no line against its own panel edge', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/missions?group=map');
    await expect(page.locator('.fh3').nth(1)).toBeVisible();
    await page.locator('.fh3').first().click();
    const last = page.locator('.gp3').first().getByTestId('file-row').last();
    await expect(last).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
});
