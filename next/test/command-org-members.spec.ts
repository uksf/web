import { expect, test } from '@playwright/test';

test('qualification switches respond to click and Space', async ({ page }) => {
    await page.goto('/__boards/command/members');
    const medic = page.getByRole('switch', { name: 'Medic' });
    await expect(medic).toHaveAttribute('aria-checked', 'true');
    await medic.click();
    await expect(medic).toHaveAttribute('aria-checked', 'false');
    await medic.press('Space');
    await expect(medic).toHaveAttribute('aria-checked', 'true');
});

test('unit checkbox responds to click and Space', async ({ page }) => {
    await page.goto('/__boards/command/units/edit');
    const checkbox = page.getByRole('checkbox', { name: 'Prefer displaying the short name' });
    await expect(checkbox).toHaveAttribute('aria-checked', 'false');
    await checkbox.click();
    await expect(checkbox).toHaveAttribute('aria-checked', 'true');
    await checkbox.press('Space');
    await expect(checkbox).toHaveAttribute('aria-checked', 'false');
});

test('unit editor enables save only after a change', async ({ page }) => {
    await page.goto('/__boards/command/units');
    await page.getByRole('button', { name: 'drag_indicator Air Troop' }).click();
    await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
    await page.getByRole('textbox', { name: 'Unit name' }).fill('Air Troop New');
    await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Select a unit to edit it')).toBeVisible();
});

test('unit groups collapse and expand', async ({ page }) => {
    await page.goto('/__boards/command/units');
    await expect(page.getByRole('button', { name: 'drag_indicator Air Troop' })).toBeVisible();
    await page.getByRole('button', { name: 'drag_indicator expand_more Strike Element' }).click();
    await expect(page.getByRole('button', { name: 'drag_indicator Air Troop' })).toHaveCount(0);
    await page.getByRole('button', { name: 'drag_indicator chevron_right Strike Element' }).click();
    await expect(page.getByRole('button', { name: 'drag_indicator Air Troop' })).toBeVisible();
});

test('training request accepts edits and closes on submit', async ({ page }) => {
    await page.goto('/__boards/command/members');
    await page.getByRole('link', { name: 'add Add or remove' }).click();
    await page.getByRole('textbox', { name: 'Training' }).fill('Combat Medic');
    await page.getByRole('textbox', { name: 'Training' }).press('Enter');
    await expect(page.getByRole('button', { name: 'Add 3 training records' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await page.getByRole('button', { name: 'Remove 3 training records' }).click();
    await expect(page.getByRole('form', { name: 'New request' })).toHaveCount(0);
});

test('grouping lets users collapse and expand a unit', async ({ page }) => {
    await page.goto('/__boards/command/members');
    await page.getByRole('button', { name: 'Group by unit' }).click();
    const boatTroop = page.getByRole('button', { name: 'expand_more Boat Troop 3' });
    await expect(page.getByRole('button', { name: /LCpl.Fairbairn.G/ })).toBeVisible();
    await boatTroop.click();
    await expect(page.getByRole('button', { name: /LCpl.Fairbairn.G/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'chevron_right Boat Troop 3' }).click();
    await expect(page.getByRole('button', { name: /LCpl.Fairbairn.G/ })).toBeVisible();
});

test('member view mode selects the chain of command', async ({ page }) => {
    await page.goto('/__boards/command/members');
    await page.getByRole('button', { name: 'My CoC' }).click();
    await expect(page.locator('.mBi b')).toHaveText(['Sgt.Holloway.P', 'OffCdt.Abernethy.F', 'LCpl.Fairbairn.G', 'Pte.Kowalski.J', 'Pte.Dunmore.W', 'Pte.Fenwick.C']);
    await expect(page.locator('.m6pg')).toContainText('1 – 6 of 6');
});

test('member search supports AND and OR terms and selection', async ({ page }) => {
    await page.goto('/__boards/command/members');
    const search = page.getByRole('textbox', { name: 'Search members' });
    await search.fill('Combat AND Medic');
    await expect(page.locator('.mBi')).toHaveCount(1);
    await page.getByRole('button', { name: /LCpl\.Fairbairn\.G/ }).click();
    await expect(page.locator('.m6sh b')).toHaveText('LCpl.Fairbairn.G');
    await expect(page.locator('.mBg .mBt').nth(1).locator('b')).toHaveText('Combat Medic');
    await expect(page.locator('.mBg .mBt').first().locator('b')).toHaveText('Lance Corporal');
    await expect(page.locator('.m6sp')).not.toContainText('Sergeant');
    await search.fill('Dunmore OR Fairbairn');
    await expect(page.locator('.mBi')).toHaveCount(2);
    await search.fill('Sergeant AND SFM');
    await expect(page.locator('.mBi')).toHaveCount(1);
    await expect(page.locator('.mBi')).toContainText('Sgt.Holloway.P');
});
