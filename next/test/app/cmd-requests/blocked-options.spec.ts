import { expect, test, type Page } from '@playwright/test';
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
        await expect(option(page, blocked)).toHaveText(`${blocked}${reason}`);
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
    await expect(option(page, 'None')).toHaveText('NoneHolds no position');
    await expect(option(page, 'None')).toHaveAttribute('aria-disabled', 'true');
    await expect(option(page, '1iC')).not.toHaveAttribute('aria-disabled', 'true');
});

test('the option names the one recipient who already has it', async ({ page }) => {
    await start(page, 'Promote or demote', ['LCpl.Fairbairn.G', 'Pte.Dunmore.W']);
    await box(page, 'New rank').click();
    await expect(option(page, 'Lance Corporal')).toHaveText('Lance CorporalLCpl.Fairbairn.G has this');
    await expect(option(page, 'Private')).toHaveText('PrivatePte.Dunmore.W has this');
    const heights = await page.getByRole('option').evaluateAll(rows => rows.map(row => Math.round(row.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
});

test('a member who already has the chosen rank cannot be added after it', async ({ page }) => {
    await start(page, 'Promote or demote', ['Pte.Dunmore.W']);
    await box(page, 'New rank').click();
    await option(page, 'Lance Corporal').click();
    await box(page, 'Recipients').fill('Fairbairn');
    await expect(option(page, 'LCpl.Fairbairn.G')).toHaveText('LCpl.Fairbairn.GAlready has this rank');
    await box(page, 'Recipients').press('Enter');
    await expect(dialog(page).getByRole('button', { name: 'Remove LCpl.Fairbairn.G' })).toHaveCount(0);
});

test('the arrow keys and Enter skip options that cannot be picked', async ({ page }) => {
    await start(page, 'Promote or demote', ['LCpl.Fairbairn.G']);
    const rank = box(page, 'New rank');
    await rank.press('ArrowDown');
    await rank.press('ArrowDown');
    await rank.press('ArrowDown');
    await expect(page.locator('.ui-combo-list [role=option].on')).toHaveText('Sergeant');
    await rank.press('Enter');
    await expect(rank).toHaveValue('Sergeant');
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
