import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'New request' });
const box = (page: Page, label: string) => dialog(page).getByRole('combobox', { name: label, exact: true });
const option = (page: Page, name: string) => page.getByRole('option', { name });
const submit = (page: Page) => dialog(page).locator('button[type=submit]');

async function start(page: Page, kind: string, recipients: string[], label = 'Recipients') {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    await dialog(page).getByRole('tab', { name: kind }).click();
    for (const name of recipients) {
        await box(page, label).fill(name);
        await option(page, name).click();
    }
}

const cases: [kind: string, recipient: string, recipientLabel: string, field: string, blocked: string, reason: string, open: string][] = [
    ['Promote or demote', 'LCpl.Fairbairn.G', 'Recipients', 'New rank', 'Lance Corporal', 'Current rank', 'Sergeant'],
    ['Assign role', 'Pte.Dunmore.W', 'Recipients', 'New role', 'Combat Medic', 'Current role', 'Rifleman'],
    ['Assign role', 'Pte.Kowalski.J', 'Recipients', 'New role', 'None', 'Current role', 'Rifleman'],
    ['Transfer', 'Pte.Wren.B', 'Recipients', 'New unit', 'Reserves', 'Current unit', 'Boat Troop'],
    ['Medic attachment', 'Sgt.Holloway.P', 'Recipient', 'Troop', 'Boat Troop', 'Current troop', 'None'],
    ['Medic attachment', 'Pte.Wren.B', 'Recipient', 'Troop', 'None', 'Not attached', 'Boat Troop'],
    ['Update training', 'LCpl.Fairbairn.G', 'Members', 'Training', 'Night Vision', 'Already held', 'Combat Medic']
];

for (const [kind, recipient, recipientLabel, field, blocked, reason, open] of cases) {
    test(`${kind}: ${blocked} cannot be picked for ${recipient}`, async ({ page }) => {
        await start(page, kind, [recipient], recipientLabel);
        await box(page, field).click();
        await expect(option(page, blocked)).toHaveText(`${blocked} ${reason}`);
        await expect(option(page, blocked)).toHaveAttribute('aria-disabled', 'true');
        await option(page, blocked).click({ force: true });
        await expect(option(page, blocked)).toBeVisible();
        await expect(option(page, open)).not.toHaveAttribute('aria-disabled', 'true');
        await option(page, open).click();
        await expect(page.getByRole('listbox')).toHaveCount(0);
    });
}

test('a position the recipient does not hold cannot be removed', async ({ page }) => {
    await start(page, 'Chain of command position', ['Sgt.Holloway.P'], 'Recipient');
    await box(page, 'Unit').click();
    await option(page, 'SFM').click();
    await box(page, 'Position').click();
    await expect(option(page, 'None')).toHaveText('None Holds no position');
    await expect(option(page, 'None')).toHaveAttribute('aria-disabled', 'true');
    await expect(option(page, '1iC')).not.toHaveAttribute('aria-disabled', 'true');
});

test('the option names the one recipient who already has it', async ({ page }) => {
    await start(page, 'Promote or demote', ['LCpl.Fairbairn.G', 'Pte.Dunmore.W']);
    await box(page, 'New rank').click();
    await expect(option(page, 'Lance Corporal')).toHaveText('Lance Corporal LCpl.Fairbairn.G has this');
    await expect(option(page, 'Private')).toHaveText('Private Pte.Dunmore.W has this');
    const heights = await page.getByRole('option').evaluateAll(rows => rows.map(row => Math.round(row.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
});

test('a member who already has the chosen rank cannot be added after it', async ({ page }) => {
    await start(page, 'Promote or demote', ['Pte.Dunmore.W']);
    await box(page, 'New rank').click();
    await option(page, 'Lance Corporal').click();
    await box(page, 'Recipients').fill('Fairbairn');
    await expect(option(page, 'LCpl.Fairbairn.G')).toHaveText('LCpl.Fairbairn.G Already has this rank');
    await box(page, 'Recipients').press('Enter');
    await expect(dialog(page).getByRole('button', { name: 'Remove LCpl.Fairbairn.G' })).toHaveCount(0);
});

test('the keyboard starts on a choice that can be picked, reads a blocked one and cannot pick it', async ({ page }) => {
    await start(page, 'Promote or demote', ['Pte.Dunmore.W']);
    const rank = box(page, 'New rank');
    const active = page.locator('.ui-combo-list [role=option].on');
    await rank.press('ArrowDown');
    await expect(active).toHaveText('Lance Corporal');
    await rank.press('ArrowUp');
    await expect(active).toHaveText('Private Current rank');
    await expect(rank).toHaveAttribute('aria-activedescendant', await active.getAttribute('id') ?? 'missing');
    await rank.press('Enter');
    await expect(active).toHaveText('Private Current rank');
    await rank.press('ArrowDown');
    await rank.press('Enter');
    await expect(rank).toHaveValue('Lance Corporal');
});

test('removing the last recipient clears the rank so any member can be added', async ({ page }) => {
    await start(page, 'Promote or demote', ['Pte.Dunmore.W']);
    await box(page, 'New rank').click();
    await option(page, 'Sergeant').click();
    await dialog(page).getByRole('button', { name: 'Remove Pte.Dunmore.W' }).click();
    await expect(box(page, 'New rank')).toHaveValue('');
    await box(page, 'Recipients').fill('Holloway');
    await option(page, 'Sgt.Holloway.P').click();
    await expect(dialog(page).getByRole('button', { name: 'Remove Sgt.Holloway.P' })).toBeVisible();
});

test('a choice several recipients have says how many', async ({ page }) => {
    await start(page, 'Assign role', ['LCpl.Fairbairn.G', 'Pte.Wren.B']);
    await box(page, 'New role').click();
    await expect(option(page, 'Rifleman')).toHaveText('Rifleman 2 recipients have this');
});

test('a training nobody holds cannot be removed', async ({ page }) => {
    await start(page, 'Update training', ['LCpl.Fairbairn.G'], 'Members');
    await dialog(page).getByRole('radio', { name: 'Remove' }).click();
    await box(page, 'Training').click();
    await expect(option(page, 'Combat Medic')).toHaveText('Combat Medic Not held');
    await expect(option(page, 'Night Vision')).not.toHaveAttribute('aria-disabled', 'true');
});

test('a request waits until the current ranks have loaded', async ({ page }) => {
    let fail = true;
    await openRequests(page, {}, { extra: [http.get(`${apiUrl}/accounts/roster`, () => fail ? HttpResponse.json({ error: 'Roster unavailable', statusCode: 400 }, { status: 400 }) : HttpResponse.json([{ id: 'dunmore', rank: 'Private', roleAssignment: '' }]))] });
    await page.getByRole('button', { name: 'New request' }).click();
    await dialog(page).getByRole('tab', { name: 'Promote or demote' }).click();
    await expect(dialog(page).getByText('Current ranks and roles did not load: Roster unavailable')).toBeVisible();
    await box(page, 'Recipients').fill('Dunmore');
    await option(page, 'Pte.Dunmore.W').click();
    await dialog(page).getByLabel('Reason').fill('Because');
    await expect(submit(page)).toBeDisabled();
    fail = false;
    await dialog(page).getByRole('button', { name: 'Retry Current ranks and roles' }).click();
    await box(page, 'New rank').click();
    await option(page, 'Sergeant').click();
    await expect(submit(page)).toBeEnabled();
});

test('changing the medic clears a troop chosen for the last one', async ({ page }) => {
    await start(page, 'Medic attachment', ['Pte.Wren.B'], 'Recipient');
    await box(page, 'Troop').click();
    await option(page, 'Boat Troop').click();
    await dialog(page).getByLabel('Reason').fill('Because');
    await expect(submit(page)).toBeEnabled();
    await box(page, 'Recipient').fill('Fenwick');
    await option(page, 'Pte.Fenwick.C').click();
    await expect(box(page, 'Troop')).toHaveValue('');
    await expect(submit(page)).toBeDisabled();
});
