import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('reopening an edited unit reloads its saved detail instead of cached values', async ({ page }) => {
    const { state, writes } = await mockCommand(page);
    await page.goto('/command/units?unit=u-air');
    const form = page.getByRole('form', { name: 'Edit Air Troop' });
    await form.getByLabel('Short name', { exact: true }).fill('Air Updated');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => writes().some(write => write.method === 'PUT' && write.path === '/units/u-air')).toBe(true);
    state.unit.shortname = 'Air Updated';
    await expect(form).toHaveCount(0);
    await page.getByRole('button', { name: 'Air Troop', exact: true }).first().click();
    await expect(page.getByRole('form', { name: 'Edit Air Troop' }).getByLabel('Short name', { exact: true })).toHaveValue('Air Updated');
});

test('saving an open unit after a move keeps the new parent and the unsaved edits', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/command/units?unit=u-air');
    const form = page.getByRole('form', { name: 'Edit Air Troop' });
    await form.getByLabel('Unit icon').fill('draft.png');
    const target = page.getByTestId('unit-row').filter({ has: page.getByRole('button', { name: 'Mortars', exact: true }) });
    await page.getByRole('button', { name: 'Move Air Troop' }).dragTo(target);
    await expect.poll(() => writes()[0]?.path).toBe('/units/u-air/parent');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(form).toHaveCount(0);
    expect(writes()[1]).toMatchObject({ method: 'PUT', path: '/units/u-air', body: { parent: 'u-support', icon: 'draft.png' } });
});

test('moving an open unit keeps its draft and refreshes detail when reopened', async ({ page }) => {
    const { state, writes } = await mockCommand(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/command/units?unit=u-air');
    const form = page.getByRole('form', { name: 'Edit Air Troop' });
    await form.getByLabel('Short name', { exact: true }).fill('Unsaved draft');
    const target = page.getByTestId('unit-row').filter({ has: page.getByRole('button', { name: 'Mortars', exact: true }) });
    await page.getByRole('button', { name: 'Move Air Troop' }).dragTo(target);
    await expect.poll(() => writes().some(write => write.method === 'PATCH' && write.path === '/units/u-air/parent')).toBe(true);
    state.unit.shortname = 'Moved Air';
    state.unit.parent = 'u-support';
    await expect(form.getByLabel('Short name', { exact: true })).toHaveValue('Unsaved draft');
    await form.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Air Troop', exact: true }).click();
    await expect(page.getByRole('form', { name: 'Edit Air Troop' }).getByLabel('Short name', { exact: true })).toHaveValue('Moved Air');
});
