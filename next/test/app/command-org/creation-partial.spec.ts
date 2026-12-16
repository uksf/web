import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('rank creation followed by a failed refresh closes the create form', async ({ page }) => {
    const { state, writes } = await mockCommand(page);
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Add rank' }).click();
    const form = page.getByRole('form', { name: 'New rank' });
    await form.getByLabel('Name', { exact: true }).fill('New Rank');
    await form.getByLabel('Abbreviation').fill('NR');
    await expect(form.getByRole('button', { name: 'Add' })).toBeEnabled();
    state.failing.push('GET /ranks');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText(/New Rank was created, but/)).toBeVisible();
    await expect(form).toHaveCount(0);
    expect(writes().filter(write => write.method === 'POST' && write.path === '/ranks')).toHaveLength(1);
});

test('training creation followed by a failed refresh closes the create form', async ({ page }) => {
    const { state, writes } = await mockCommand(page);
    await page.goto('/command/training');
    await page.getByRole('button', { name: 'Add training' }).click();
    const form = page.getByRole('form', { name: 'New training' });
    await form.getByLabel('Training', { exact: true }).fill('New Training');
    await expect(form.getByRole('button', { name: 'Add' })).toBeEnabled();
    state.failing.push('GET /trainings');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText(/New Training was created, but/)).toBeVisible();
    await expect(form).toHaveCount(0);
    expect(writes().filter(write => write.method === 'POST' && write.path === '/trainings')).toHaveLength(1);
});

test('failed rank placement reports the created rank and keeps it in the list', async ({ page }) => {
    const { state, writes } = await mockCommand(page);
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: 'Insert a rank after Private' }).click();
    const form = page.getByRole('form', { name: 'New rank' });
    await form.getByLabel('Name', { exact: true }).fill('New Rank');
    await form.getByLabel('Abbreviation').fill('NR');
    await expect(form.getByRole('button', { name: 'Add' })).toBeEnabled();
    state.failing.push('POST /ranks/order');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText(/New Rank was created, but/)).toBeVisible();
    await expect(page.getByTestId('rank-row').filter({ hasText: 'New Rank' })).toHaveCount(1);
    expect(writes().filter(write => write.method === 'POST' && write.path === '/ranks')).toHaveLength(1);
});

test('failed training category assignment reports the created training', async ({ page }) => {
    const { state, writes } = await mockCommand(page);
    state.failing.push(`PUT /trainings/training-new-${state.trainings.length}/category`);
    await page.goto('/command/training');
    await page.getByRole('button', { name: 'Add Fire support training' }).click();
    const form = page.getByRole('form', { name: 'New training' });
    await form.getByLabel('Training', { exact: true }).fill('Mortar Controller');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText(/Mortar Controller was created, but/)).toBeVisible();
    await expect(form).toHaveCount(0);
    expect(writes().filter(write => write.method === 'POST' && write.path === '/trainings')).toHaveLength(1);
});
