import { expect, test, type Page } from '@playwright/test';
import { openRequests, type Sent } from './handlers';

const posts = (sent: Sent[]) => sent.filter(call => call.method !== 'GET');
const dialog = (page: Page) => page.getByRole('dialog', { name: 'New request' });
const pick = async (page: Page, label: string, option: string) => {
    await dialog(page).getByRole('combobox', { name: label, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
};
const chips = async (page: Page, label: string, values: string[]) => {
    for (const value of values) {
        await dialog(page).getByRole('combobox', { name: label }).fill(value);
        await page.getByRole('option', { name: value }).click();
    }
};
const open = async (page: Page, kind?: string) => {
    await page.getByRole('button', { name: 'New request' }).click();
    if (kind) await dialog(page).getByRole('tab', { name: kind }).click();
};
const submit = (page: Page) => dialog(page).locator('button[type=submit]');

test('promotion sends one rank request per recipient and closes', async ({ page }) => {
    const { sent } = await openRequests(page);
    await open(page);
    await chips(page, 'Recipients', ['Pte.Ellingham.O', 'Pte.Dunmore.W']);
    await pick(page, 'New rank', 'Lance Corporal');
    await expect(submit(page)).toBeDisabled();
    await dialog(page).getByLabel('Reason').fill('Both lead fireteams');
    await submit(page).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(posts(sent)).toEqual([
        { method: 'POST', path: '/commandrequests/create/rank', body: { recipient: 'ellingham', value: 'Lance Corporal', reason: 'Both lead fireteams' } },
        { method: 'POST', path: '/commandrequests/create/rank', body: { recipient: 'dunmore', value: 'Lance Corporal', reason: 'Both lead fireteams' } }
    ]);
});

const single: [kind: string, fill: (page: Page) => Promise<void>, path: string, body: Record<string, string>][] = [
    ['Transfer', async page => { await chips(page, 'Recipients', ['Pte.Wren.B']); await pick(page, 'New unit', 'Boat Troop'); }, 'transfer', { recipient: 'wren', value: 'boat' }],
    ['Assign role', async page => { await chips(page, 'Recipients', ['Pte.Ellingham.O']); await pick(page, 'New role', 'Section 2IC'); }, 'role', { recipient: 'ellingham', value: 'Section 2IC' }],
    ['Chain of command position', async page => { await pick(page, 'Recipient', 'Sgt.Holloway.P'); await pick(page, 'Unit', 'SFM'); await pick(page, 'Position', 'NCOiC'); }, 'chainofcommandposition', { recipient: 'holloway', value: 'sfm', secondaryValue: 'NCOiC' }],
    ['Unit removal', async page => { await pick(page, 'Recipient', 'Pte.Fenwick.C'); await pick(page, 'Unit', 'Pathfinders'); }, 'unitremoval', { recipient: 'fenwick', value: 'pathfinders' }],
    ['Medic attachment', async page => { await pick(page, 'Recipient', 'Sgt.Holloway.P'); await pick(page, 'Troop', 'Air Troop'); }, 'medicattachment', { recipient: 'holloway', troopId: 'air' }],
    ['Discharge', async page => { await chips(page, 'Recipients', ['Pte.Gallagher.S']); }, 'discharge', { recipient: 'gallagher' }]
];

for (const [kind, fill, path, body] of single) {
    test(`${kind} sends its create request`, async ({ page }) => {
        const { sent } = await openRequests(page);
        await open(page, kind);
        await fill(page);
        await dialog(page).getByLabel('Reason').fill('Because');
        await submit(page).click();
        await expect(dialog(page)).toHaveCount(0);
        expect(posts(sent)).toEqual([{ method: 'POST', path: `/commandrequests/create/${path}`, body: { ...body, reason: 'Because' } }]);
    });
}

test('a rejected create shows the API error', async ({ page }) => {
    await openRequests(page, { failWith: { status: 400, error: 'An equivalent request already exists' } });
    await open(page, 'Discharge');
    await chips(page, 'Recipients', ['Pte.Gallagher.S']);
    await dialog(page).getByLabel('Reason').fill('Inactive');
    await submit(page).click();
    await expect(page.getByText('An equivalent request already exists')).toBeVisible();
});

test('the dialog closes with Escape, the close button and Cancel', async ({ page }) => {
    await openRequests(page);
    await open(page);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await open(page);
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await open(page);
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog(page)).toHaveCount(0);
});

test('update training enables once a member and a training are chosen, and adds the missing records', async ({ page }) => {
    const { sent } = await openRequests(page);
    await open(page, 'Update training');
    await expect(submit(page)).toBeDisabled();
    await chips(page, 'Members', ['Pte.Ellingham.O']);
    await expect(submit(page)).toBeDisabled();
    await chips(page, 'Training', ['Fast Rope Qualified']);
    await expect(submit(page)).toBeEnabled();
    await chips(page, 'Members', ['Pte.Dunmore.W', 'Pte.Kowalski.J', 'LCpl.Fairbairn.G']);
    await chips(page, 'Training', ['Night Vision']);
    await expect(dialog(page).getByRole('checkbox', { name: 'Pte.Ellingham.O: Night Vision' })).toHaveCount(0);
    await expect(submit(page)).toHaveText('Add 5 training records');
    await dialog(page).getByRole('checkbox', { name: 'Pte.Kowalski.J: Night Vision' }).click();
    await expect(submit(page)).toHaveText('Add 4 training records');
    await submit(page).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(posts(sent)).toEqual([
        { method: 'PATCH', path: '/accounts/training', body: { accountIds: ['ellingham', 'kowalski'], trainingIds: ['fastrope'], remove: false } },
        { method: 'PATCH', path: '/accounts/training', body: { accountIds: ['dunmore'], trainingIds: ['fastrope', 'nv'], remove: false } }
    ]);
});

test('update training removes held records', async ({ page }) => {
    const { sent } = await openRequests(page);
    await open(page, 'Update training');
    await chips(page, 'Members', ['LCpl.Fairbairn.G', 'Pte.Ellingham.O']);
    await dialog(page).getByRole('radio', { name: 'Remove' }).click();
    await chips(page, 'Training', ['Night Vision']);
    await expect(submit(page)).toHaveText('Remove 2 training records');
    await submit(page).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(posts(sent)).toEqual([{ method: 'PATCH', path: '/accounts/training', body: { accountIds: ['fairbairn', 'ellingham'], trainingIds: ['nv'], remove: true } }]);
});

test.describe('phone', () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test('picks a request type full screen and goes back', async ({ page }) => {
        const { sent } = await openRequests(page);
        await page.getByRole('button', { name: 'New request' }).click();
        const sheet = page.getByRole('dialog', { name: 'New request' });
        await sheet.getByRole('button', { name: 'Discharge', exact: true }).click();
        const form = page.getByRole('dialog', { name: 'Discharge' });
        await form.getByRole('button', { name: 'Back' }).click();
        await sheet.getByRole('button', { name: 'Discharge', exact: true }).click();
        await form.getByRole('combobox', { name: 'Recipients' }).fill('Pte.Gallagher.S');
        await page.getByRole('option', { name: 'Pte.Gallagher.S' }).click();
        await form.getByLabel('Reason').fill('Inactive');
        await form.getByRole('button', { name: 'Submit discharge request' }).click();
        await expect(form).toHaveCount(0);
        expect(posts(sent)).toEqual([{ method: 'POST', path: '/commandrequests/create/discharge', body: { recipient: 'gallagher', reason: 'Inactive' } }]);
    });
});

test('a position request holds the unit until a recipient is chosen, and the position until a unit is chosen', async ({ page }) => {
    await openRequests(page);
    await open(page, 'Chain of command position');
    const field = (label: string) => dialog(page).getByRole('combobox', { name: label, exact: true });
    await expect(field('Unit')).toBeDisabled();
    await expect(field('Position')).toBeDisabled();
    await pick(page, 'Recipient', 'Sgt.Holloway.P');
    await expect(field('Unit')).toBeEnabled();
    await expect(field('Position')).toBeDisabled();
    await pick(page, 'Unit', 'SFM');
    await expect(field('Position')).toBeEnabled();
});
