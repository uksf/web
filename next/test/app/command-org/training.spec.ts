import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('training loads and an add posts the form and refetches', async ({ page }) => {
    const { writes, calls } = await mockCommand(page);
    await page.goto('/command/training');
    const rows = page.getByTestId('training-row');
    const total = (await import('./fixtures')).trainings.length;
    await expect(rows).toHaveCount(total);
    await page.getByRole('button', { name: 'Add training' }).click();
    const form = page.getByRole('form', { name: 'New training' });
    await form.getByLabel('Training', { exact: true }).fill('Jungle Warfare');
    await form.getByLabel('Short name').fill('JW');
    await form.getByLabel('TeamSpeak').fill('901');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(form).toHaveCount(0);
    await expect(rows).toHaveCount(total + 1);
    expect(writes()).toEqual([{ method: 'POST', path: '/trainings', body: { name: 'Jungle Warfare', shortName: 'JW', teamspeakGroup: '901' } }]);
    expect(calls.filter(call => call.method === 'GET' && call.path === '/trainings').length).toBeGreaterThan(1);
});

test('a duplicate short name blocks the save with the unique check message', async ({ page, }) => {
    const { state } = await mockCommand(page);
    await page.goto('/command/training');
    const first = state.trainings[0];
    const second = state.trainings[1];
    await page.getByRole('button', { name: `Edit ${second.name}`, exact: true }).click();
    const form = page.getByRole('form', { name: `Edit ${second.name}` });
    await form.getByLabel('Short name').fill(first.shortName);
    await expect(form.getByRole('alert')).toHaveText(/short name is already in use/);
    await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('editing a training patches it and deleting one calls DELETE after confirming', async ({ page }) => {
    const { writes, state } = await mockCommand(page);
    await page.goto('/command/training');
    const target = state.trainings[2];
    await page.getByRole('button', { name: `Edit ${target.name}`, exact: true }).click();
    const form = page.getByRole('form', { name: `Edit ${target.name}` });
    await form.getByLabel('TeamSpeak').fill('777');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('training-row').filter({ hasText: '777' })).toHaveCount(1);
    await page.getByRole('button', { name: `Delete ${target.name}`, exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete training' }).click();
    await expect(page.getByTestId('training-row').filter({ hasText: target.name })).toHaveCount(0);
    expect(writes()).toEqual([
        { method: 'PATCH', path: '/trainings', body: { id: target.id, name: target.name, shortName: target.shortName, teamspeakGroup: '777', categoryId: target.categoryId } },
        { method: 'DELETE', path: `/trainings/${target.id}`, body: undefined }
    ]);
});

test('no training shows the empty state', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.trainings = [];
    await page.goto('/command/training');
    await expect(page.getByText('No training has been added yet')).toBeVisible();
});
