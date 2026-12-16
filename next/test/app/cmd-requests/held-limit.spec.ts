import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

test('more than 200 selected members never produces an oversized training lookup', async ({ page }) => {
    test.setTimeout(180_000);
    const members = Array.from({ length: 201 }, (_, index) => ({ id: `member-${index}`, displayName: `Member ${String(index).padStart(3, '0')}` }));
    const sizes: number[] = [];
    const extra = [
        http.get(`${apiUrl}/accounts/members`, () => HttpResponse.json(members)),
        http.get(`${apiUrl}/accounts/training`, ({ request }) => {
            const ids = new URL(request.url).searchParams.getAll('ids');
            sizes.push(ids.length);
            return HttpResponse.json(ids.map(id => ({ id, trainings: [] })));
        })
    ];
    await openRequests(page, {}, { extra });
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Update training' }).click();
    for (const member of members) {
        await dialog.getByRole('combobox', { name: 'Members' }).fill(member.displayName);
        await page.getByRole('option', { name: member.displayName, exact: true }).click();
    }
    await expect(dialog.getByText('Select at most 200 members for a training update.')).toBeVisible();
    await expect(dialog.locator('button[type=submit]')).toBeDisabled();
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(200);
});
