import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'New request' });
const roster = Array.from({ length: 30 }, (_, index) => ({ id: `m${index}`, displayName: `Pte.Member${String(index).padStart(2, '0')}.A` }));
const manyMembers = [http.get(`${apiUrl}/accounts/members`, () => HttpResponse.json(roster))];

async function swipeUp(page: Page, x: number, y: number, distance: number) {
    const client = await page.context().newCDPSession(page);
    const steps = 8;
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    for (let step = 1; step <= steps; step++) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - (distance * step) / steps, id: 1 }] });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await client.detach();
}

test('a swipe on a long phone list scrolls without selecting', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
    const page = await context.newPage();
    try {
        await openRequests(page, {}, { extra: manyMembers });
        await page.getByRole('button', { name: 'New request' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Promote or demote' }).click();
        const sheet = page.getByRole('dialog', { name: 'Promote or demote' });
        await sheet.getByRole('combobox', { name: 'Recipients' }).click();
        const list = page.getByRole('listbox', { name: 'Recipients' });
        const option = list.getByRole('option').first();
        const box = await option.boundingBox();
        if (!box) throw new Error('Recipients option has no box to swipe');
        await swipeUp(page, box.x + box.width / 2, box.y + box.height / 2, 160);
        await expect(sheet.getByRole('button', { name: /^Remove / })).toHaveCount(0);
        await expect(list).toBeVisible();
        expect(await list.evaluate(element => element.scrollTop), 'phone list scrollTop after a swipe that started on an option').toBeGreaterThan(0);
    } finally {
        await context.close();
    }
});

test('a tap selects a combobox option', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
    const page = await context.newPage();
    try {
        await openRequests(page);
        await page.getByRole('button', { name: 'New request' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Promote or demote' }).click();
        const sheet = page.getByRole('dialog', { name: 'Promote or demote' });
        await sheet.getByRole('combobox', { name: 'Recipients' }).tap();
        await page.getByRole('option', { name: 'Pte.Wren.B' }).tap();
        await expect(sheet.getByRole('button', { name: 'Remove Pte.Wren.B' })).toBeVisible();
    } finally {
        await context.close();
    }
});

test('a click-only event selects a combobox option', async ({ page }) => {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    await dialog(page).getByRole('combobox', { name: 'Recipients' }).click();
    await page.getByRole('option', { name: 'Pte.Wren.B' }).dispatchEvent('click');
    await expect(dialog(page).getByRole('button', { name: 'Remove Pte.Wren.B' })).toBeVisible();
});

test('clicking the single-select chevron opens the list', async ({ page }) => {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    await dialog(page).getByRole('tab', { name: 'Assign role' }).click();
    await dialog(page).getByRole('combobox', { name: 'Recipients' }).click();
    await page.getByRole('option').first().click();
    const role = dialog(page).getByRole('combobox', { name: 'New role', exact: true });
    await expect(role).toBeEnabled();
    const arrow = role.locator('xpath=following-sibling::*[contains(@class,"ui-combo-arrow")]');
    const box = await arrow.boundingBox();
    if (!box) throw new Error('New role chevron has no box');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(role).toBeFocused();
    await expect(page.getByRole('listbox', { name: 'New role' })).toBeVisible();
});
