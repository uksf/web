import { expect, test } from '@playwright/test';
import { initialState, mockCommand } from './command-mock';

test('a failed role uniqueness lookup blocks creation and explains the failure', async ({ page }) => {
    const state = initialState();
    state.failing.push('POST /roles/Signaller');
    const { writes } = await mockCommand(page, { state });
    await page.goto('/command/roles');
    await page.getByRole('button', { name: 'Add role' }).click();
    const form = page.getByRole('form', { name: 'New role' });
    await form.getByLabel('Role name').fill('Signaller');
    await expect(form.getByRole('button', { name: 'Add' })).toBeDisabled();
    await expect(form.getByRole('alert')).toContainText('Could not check');
    await expect(form.getByRole('button', { name: 'Add' })).toBeDisabled();
    expect(writes()).toEqual([]);
    state.failing = [];
    await form.getByLabel('Role name').fill('Signalman');
    await form.getByLabel('Role name').fill('Signaller');
    await expect(form.getByRole('button', { name: 'Add' })).toBeEnabled();
    await form.getByRole('button', { name: 'Add' }).click();
    await expect.poll(writes).toEqual([{ method: 'PUT', path: '/roles', body: { name: 'Signaller' } }]);
});

test('rank, training and unit forms block saving when uniqueness lookups fail', async ({ page }) => {
    const state = initialState();
    state.failing.push('POST /ranks/NewRank', 'GET /trainings/check-unique', 'GET /units/exists/NewUnit');
    const { writes } = await mockCommand(page, { state });
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Add rank' }).click();
    const rank = page.getByRole('form', { name: 'New rank' });
    await rank.getByLabel('Name', { exact: true }).fill('NewRank');
    await rank.getByLabel('Abbreviation').fill('NR');
    await expect(rank.getByRole('alert')).toContainText('Could not check uniqueness: The API refused the change');
    await expect(rank.getByRole('button', { name: 'Add' })).toBeDisabled();
    await page.goto('/command/training');
    await page.getByRole('button', { name: 'Add training' }).click();
    const training = page.getByRole('form', { name: 'New training' });
    await training.getByLabel('Training', { exact: true }).fill('NewTraining');
    await expect(training.getByRole('alert')).toContainText('Could not check uniqueness: The API refused the change');
    await expect(training.getByRole('button', { name: 'Add' })).toBeDisabled();
    await page.goto('/command/units');
    await page.getByRole('button', { name: 'Add unit' }).click();
    const unit = page.getByRole('form', { name: 'New unit' });
    await unit.getByLabel('Unit name').fill('NewUnit');
    await unit.getByLabel('Short name', { exact: true }).fill('NU');
    await expect(unit.getByRole('alert')).toContainText('Could not check uniqueness: The API refused the change');
    await expect(unit.getByRole('button', { name: 'Add unit' })).toBeDisabled();
    expect(writes()).toEqual([]);
});
