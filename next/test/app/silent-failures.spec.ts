import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { adminApi, route } from './admin/admin-mocks';
import { variableItems } from './admin/page-fixtures';
import { infoState, mockInfo } from './info/info-mock';
import { apiUrl, mockApi } from './mock-api';
import { fixedNow, serversHandlers } from './ops-servers/servers-fixtures';

const refuse = (error: string) => () => HttpResponse.json({ error, statusCode: 400, detailCode: 0, validation: null }, { status: 400 });

test('a card move the server refuses says why', async ({ page }) => {
    const state = infoState();
    await mockInfo(page, 'member', state, [http.put(`${apiUrl}/boards/:id/cards/:card/move`, refuse('Only the card owner can move it'))]);
    await page.goto('/information/boards/unit-tasks');
    const from = (await page.locator('[data-card="c1"]').boundingBox())!;
    const to = (await page.locator('[data-card="c6"]').boundingBox())!;
    await page.mouse.move(from.x + 20, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(from.x + 60, from.y + 30, { steps: 4 });
    await page.mouse.move(to.x + to.width / 2, to.y + to.height + 20, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByText('Only the card owner can move it')).toBeVisible();
});

test('a variable the server refuses to save says why and stays open', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems), http.patch(`${apiUrl}/variables`, refuse('That value is not allowed'))]);
    await page.goto('/admin/variables');
    await page.getByRole('button', { name: /^Edit / }).first().click();
    const field = page.getByLabel(/^Value of /);
    await field.fill('changed');
    await field.press('Enter');
    await expect(page.getByText('That value is not allowed')).toBeVisible();
    await expect(field).toHaveValue('changed');
});

test('Clear all says when the notifications were not cleared', async ({ page }) => {
    await mockApi(page, { role: 'member', extra: [http.post(`${apiUrl}/notifications/clear`, refuse('No'))] });
    await page.goto('/home');
    await page.getByRole('button', { name: /^Notifications/ }).click();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByText('The notifications were not cleared')).toBeVisible();
});

test('the server editor says when the saved passwords did not load', async ({ page }) => {
    await page.clock.setFixedTime(fixedNow);
    await mockApi(page, { role: 'admin', extra: [http.get(`${apiUrl}/gameservers/server-quaternary`, refuse('No')), ...serversHandlers({}, [])] });
    await page.goto('/operations/servers?server=server-quaternary&edit=1');
    await expect(page.getByText('The saved passwords did not load')).toBeVisible();
});
