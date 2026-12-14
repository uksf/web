import { expect, test } from '@playwright/test';
import { horizontalOverflow } from '../control-audit';
import { mockInfo } from './info-mock';

const pages = ['/information', '/information/about', '/information/boards', '/information/boards/unit-tasks', '/information/boards/unit-tasks?card=c4', '/information/docs', '/information/docs?folder=f-medical&document=d-sop'];

for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    test(`information pages have no horizontal overflow at ${width}px`, async ({ page }) => {
        test.setTimeout(60_000);
        await page.setViewportSize({ width, height: 900 });
        await mockInfo(page, 'admin');
        const found: string[] = [];
        for (const path of pages) {
            await page.goto(path);
            await page.locator('#main').waitFor();
            await page.waitForLoadState('networkidle');
            const overflow = await horizontalOverflow(page);
            if (overflow > 0) found.push(`${path} ${overflow}px`);
        }
        expect(found).toEqual([]);
    });
}

test('phone board switches columns with tabs and opens the card sheet', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks');
    await expect(page.getByRole('tabpanel', { name: 'Todo' }).locator('.kc')).toHaveCount(2);
    await page.getByRole('tab', { name: /Done/ }).click();
    await expect(page.getByRole('tab', { name: /Done/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'Done' }).locator('.kc')).toHaveCount(4);
    await page.locator('[data-card="c7"]').click();
    await expect(page.getByRole('dialog', { name: 'Card details' }).getByLabel('Card title')).toHaveValue('Use of assets SOP');
    await expect(page).toHaveURL(/card=c7/);
});

test('phone docs shows the tree, then the document with a picker back to the tree', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockInfo(page, 'member');
    await page.goto('/information/docs');
    const tree = page.getByRole('navigation', { name: 'Docs' });
    await tree.getByRole('button', { name: 'Medical', exact: true }).click();
    await tree.getByRole('link', { name: 'Casualty care SOP' }).click();
    await expect(page.getByTestId('document')).toContainText('Return fire');
    await expect(tree).toHaveCount(0);
    await page.getByRole('button', { name: /Medical \/ Casualty care SOP/ }).click();
    await expect(tree.getByRole('link', { name: 'Casualty care SOP' })).toHaveAttribute('aria-current', 'page');
});
