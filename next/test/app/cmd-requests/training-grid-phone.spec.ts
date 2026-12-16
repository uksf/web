import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

test('phone training grid keeps long columns readable and each checkbox reachable', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 812 });
    const names = ['Communications Qualification', 'Advanced Navigation', 'Medical Training', 'Night Operations'];
    const extra = [http.get(`${apiUrl}/trainings`, () => HttpResponse.json(names.map((name, index) => ({ id: `training-${index}`, name }))))];
    await openRequests(page, {}, { extra });
    await page.getByRole('button', { name: 'New request' }).click();
    await page.getByRole('button', { name: 'Update training' }).click();
    const dialog = page.getByRole('dialog', { name: 'Update training' });
    await dialog.getByRole('combobox', { name: 'Members' }).fill('Pte.Ellingham.O');
    await page.getByRole('option', { name: 'Pte.Ellingham.O' }).click();
    for (const name of names) {
        await dialog.getByRole('combobox', { name: 'Training' }).fill(name);
        await page.getByRole('option', { name, exact: true }).click();
    }
    const grid = dialog.getByRole('group', { name: 'Training records' });
    const headers = grid.locator('.gh');
    const bounds = await headers.evaluateAll(nodes => nodes.map(node => { const rect = node.getBoundingClientRect(); return { left: rect.left, right: rect.right, width: rect.width }; }));
    for (const [index, item] of bounds.entries()) {
        if (index > 0) {
            expect(item.width, `${names[index - 1]} header is too narrow`).toBeGreaterThanOrEqual(100);
            expect(item.left, `${names[index - 1]} overlaps the previous header`).toBeGreaterThanOrEqual(bounds[index - 1].right - 1);
        }
    }
    for (const name of names) {
        const checkbox = grid.getByRole('checkbox', { name: `Pte.Ellingham.O: ${name}` });
        await checkbox.click();
        await expect(checkbox).toHaveAttribute('aria-checked', 'false');
    }
});
