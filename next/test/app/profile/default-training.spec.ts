import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';

for (const role of ['admin', 'member'] as const) {
    test(`the default ${role} profile receives training records rather than an account`, async ({ page }) => {
        await mockApi(page, { role });
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        const training = page.waitForResponse(response => response.request().method() === 'GET' && new URL(response.url()).pathname === '/accounts/training');
        await page.goto('/profile');
        expect(await (await training).json()).toEqual([{ id: `${role}-1`, trainings: [] }]);
        await expect(page.getByRole('heading', { name: /Training and qualifications/ })).toBeVisible();
        expect(errors).toEqual([]);
    });
}
