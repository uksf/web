import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from './mock-api';

const people = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `acc-${index}`, displayName: `Pte.Member.${String(index).padStart(2, '0')}` }));

for (const [name, height, count, side] of [['opens above a control at the bottom of the window', 720, 1, 'above'], ['keeps a long list inside the window', 720, 40, 'above'], ['opens below when there is room', 1100, 3, 'below']] as const) {
    test(`a select list ${name}`, async ({ page }) => {
        await page.setViewportSize({ width: 1280, height });
        await mockApi(page, { role: 'admin', extra: [http.get(`${apiUrl}/accounts/active`, () => HttpResponse.json(people(count)))] });
        await page.goto('/admin/tools');
        const control = page.getByRole('combobox', { name: 'Select account to impersonate' });
        await control.click();
        const list = page.getByRole('listbox');
        await expect(list).toBeVisible();
        const button = (await control.boundingBox())!;
        const box = (await list.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        if (side === 'above') expect(box.y + box.height).toBeCloseTo(button.y, 0);
        else expect(box.y).toBeCloseTo(button.y + button.height, 0);
        await page.getByRole('option', { name: 'Pte.Member.00' }).click();
        await expect(control).toHaveText(/Pte\.Member\.00/);
    });
}

test('a select list taller than both sides of a short window is cut to the larger side and scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 320 });
    await mockApi(page, { role: 'admin', extra: [http.get(`${apiUrl}/accounts/active`, () => HttpResponse.json(people(40)))] });
    await page.goto('/admin/tools');
    const control = page.getByRole('combobox', { name: 'Select account to impersonate' });
    await control.scrollIntoViewIfNeeded();
    await control.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await control.click();
    const box = (await page.getByRole('listbox').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(320);
    await page.getByRole('option', { name: 'Pte.Member.39' }).click();
    await expect(control).toHaveText(/Pte\.Member\.39/);
});
