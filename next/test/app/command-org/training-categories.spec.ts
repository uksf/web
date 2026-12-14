import { expect, test, type Page } from '@playwright/test';
import { mockCommand } from './command-mock';

const headers = (page: Page) => page.getByTestId('training').locator('div.bh').evaluateAll(items => items.map(item => `${item.firstChild?.textContent} ${item.querySelector('small')?.textContent}`));
const board = ['Basic training 4', 'Infantry 8', 'Troop skills 6', 'Medical 5', 'Fire support 3', 'Aviation 17'];

test('training rows sit under their category headers with counts', async ({ page }) => {
    await mockCommand(page);
    await page.goto('/command/training');
    await expect.poll(() => headers(page)).toEqual(board);
});

test('adding and renaming a category calls the API and shows the new header', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/training');
    await page.getByRole('button', { name: 'Add category' }).click();
    const form = page.getByRole('form', { name: 'New category' });
    await form.getByLabel('Category name').fill('Jungle');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect.poll(() => headers(page)).toEqual([...board, 'Jungle 0']);
    await page.getByRole('button', { name: 'Rename Medical' }).click();
    const rename = page.getByRole('form', { name: 'Rename Medical' });
    await rename.getByLabel('Category name').fill('Medicine');
    await rename.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => headers(page)).toContain('Medicine 5');
    expect(writes()).toEqual([
        { method: 'POST', path: '/training-categories', body: { name: 'Jungle' } },
        { method: 'PATCH', path: '/training-categories/category-3', body: { name: 'Medicine' } }
    ]);
});

test('deleting a category confirms, calls DELETE and moves its trainings to No category', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/training');
    await page.getByRole('button', { name: 'Delete Fire support category' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('3 trainings are in this category');
    await dialog.getByRole('button', { name: 'Delete category' }).click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => headers(page)).toEqual(['Basic training 4', 'Infantry 8', 'Troop skills 6', 'Medical 5', 'Aviation 17', 'No category 3']);
    expect(writes()).toEqual([{ method: 'DELETE', path: '/training-categories/category-4', body: undefined }]);
});

test('a training is assigned to a category and then cleared', async ({ page }) => {
    const { writes } = await mockCommand(page);
    await page.goto('/command/training');
    await page.getByRole('combobox', { name: 'Category of Phase 1' }).click();
    await page.getByRole('option', { name: 'Medical' }).click();
    await expect.poll(() => headers(page)).toEqual(['Basic training 3', 'Infantry 8', 'Troop skills 6', 'Medical 6', 'Fire support 3', 'Aviation 17']);
    await page.getByRole('combobox', { name: 'Category of Phase 1' }).click();
    await page.getByRole('option', { name: 'No category' }).click();
    await expect.poll(() => headers(page)).toEqual(['Basic training 3', 'Infantry 8', 'Troop skills 6', 'Medical 5', 'Fire support 3', 'Aviation 17', 'No category 1']);
    expect(writes()).toEqual([
        { method: 'PUT', path: '/trainings/training-0/category', body: { categoryId: 'category-3' } },
        { method: 'PUT', path: '/trainings/training-0/category', body: { categoryId: null } }
    ]);
});

test('adding a training from a category header posts it and assigns that category', async ({ page }) => {
    const { writes, state } = await mockCommand(page);
    await page.goto('/command/training');
    await page.getByRole('button', { name: 'Add Fire support training' }).click();
    const form = page.getByRole('form', { name: 'New training' });
    await form.getByLabel('Training', { exact: true }).fill('Mortar Controller');
    await form.getByLabel('Short name').fill('MFC');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect.poll(() => headers(page)).toContain('Fire support 4');
    const id = `training-new-${state.trainings.length - 1}`;
    expect(writes()).toEqual([
        { method: 'POST', path: '/trainings', body: { name: 'Mortar Controller', shortName: 'MFC', teamspeakGroup: '' } },
        { method: 'PUT', path: `/trainings/${id}/category`, body: { categoryId: 'category-4' } }
    ]);
});

test('a refused category change shows the API error and keeps the form open', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.failing = ['POST /training-categories'];
    await page.goto('/command/training');
    await page.getByRole('button', { name: 'Add category' }).click();
    const form = page.getByRole('form', { name: 'New category' });
    await form.getByLabel('Category name').fill('Jungle');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText('The API refused the change')).toBeVisible();
    await expect(form).toBeVisible();
    expect(state.categories).toHaveLength(6);
});

test.describe('phone', () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test('groups trainings by category and assigns from the sheet', async ({ page }) => {
        const { writes } = await mockCommand(page);
        await page.goto('/command/training');
        await expect(page.locator('.r7g')).toHaveText(['Basic training', 'Infantry', 'Troop skills', 'Medical', 'Fire support', 'Aviation']);
        await page.getByRole('button', { name: /^SFC/ }).click();
        await page.getByRole('combobox', { name: 'Category' }).click();
        await page.getByRole('option', { name: 'Aviation' }).click();
        await expect(page.getByRole('combobox', { name: 'Category' })).toHaveText('Aviation');
        expect(writes()).toEqual([{ method: 'PUT', path: '/trainings/training-25/category', body: { categoryId: 'category-5' } }]);
    });
});
