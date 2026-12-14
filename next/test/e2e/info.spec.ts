import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

type Credentials = { email: string; password: string };

const accountFolder = process.env.E2E_ACCOUNT_DIR ?? join(homedir(), '.local/state/uksf-rebuild/e2e');
const account = (role: 'admin' | 'member'): Credentials => JSON.parse(readFileSync(join(accountFolder, `info-${role}.json`), 'utf8')) as Credentials;
const stamp = Date.now().toString(36);

async function signIn(page: Page, role: 'admin' | 'member') {
    const { email, password } = account(role);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
}

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('admin creates a board, works its cards and deletes it', async ({ page }) => {
    test.setTimeout(120_000);
    const name = `E2E Info board ${stamp}`;
    await signIn(page, 'admin');
    await page.goto('/information/boards');
    await page.getByRole('button', { name: 'Create board' }).click();
    const create = page.getByRole('dialog', { name: 'Create board' });
    await create.getByLabel('Board name').fill(name);
    await create.getByRole('button', { name: 'Create' }).click();
    await expect(create).toHaveCount(0);
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();

    await page.getByLabel('New card title').fill('First e2e card');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(column(page, 'Todo')).toContainText('First e2e card');

    const card = page.locator('.kc', { hasText: 'First e2e card' });
    const from = await card.boundingBox();
    const to = await column(page, 'In Progress').locator('.kb').boundingBox();
    if (!from || !to) throw new Error('layout missing');
    await page.mouse.move(from.x + 20, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(from.x + 60, from.y + 30, { steps: 4 });
    await page.mouse.move(to.x + to.width / 2, to.y + 30, { steps: 8 });
    await page.mouse.up();
    await expect(column(page, 'In Progress')).toContainText('First e2e card');
    await page.reload();
    await expect(column(page, 'In Progress')).toContainText('First e2e card');

    await page.locator('.kc', { hasText: 'First e2e card' }).click();
    const detail = page.getByRole('dialog', { name: 'Card details' });
    await detail.getByLabel('Card title').fill('Renamed e2e card');
    await detail.getByRole('button', { name: 'Save' }).click();
    await expect(detail).toHaveCount(0);
    await expect(column(page, 'In Progress')).toContainText('Renamed e2e card');

    await page.locator('.kc', { hasText: 'Renamed e2e card' }).click();
    await detail.getByLabel('Write a comment').fill('E2E comment');
    await detail.getByLabel('Write a comment').press('Enter');
    await expect(detail.locator('.cm').first()).toContainText('E2E comment');
    await detail.getByRole('button', { name: 'Delete comment' }).click();
    await expect(detail.locator('.cm')).toHaveCount(0);
    await detail.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.locator('.info-confirm').getByRole('button', { name: 'Delete' }).click();
    await expect(detail).toHaveCount(0);
    await expect(page.locator('.kc', { hasText: 'Renamed e2e card' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Board settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Board settings' });
    await settings.getByLabel('Board name').fill(`${name} renamed`);
    await settings.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('heading', { name: `${name} renamed` })).toBeVisible();

    await page.getByRole('link', { name: 'Back to boards' }).click();
    await page.getByRole('button', { name: `Options for ${name} renamed` }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.locator('.info-confirm').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('link', { name: `${name} renamed` })).toHaveCount(0);
});

test('admin creates a folder and document, edits the content and deletes both', async ({ page }) => {
    test.setTimeout(120_000);
    const folder = `E2E Info folder ${stamp}`;
    await signIn(page, 'admin');
    await page.goto('/information/docs');
    const tree = page.getByRole('navigation', { name: 'Docs' });
    await page.getByRole('button', { name: 'Create new folder' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create new folder' });
    await dialog.getByLabel('Folder name').fill(folder);
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(tree.getByRole('button', { name: folder, exact: true })).toBeVisible();

    await tree.getByRole('button', { name: `Create new document in ${folder}` }).click();
    const docDialog = page.getByRole('dialog', { name: 'Create new document' });
    await docDialog.getByLabel('Document name').fill('E2E document');
    await docDialog.getByRole('button', { name: 'Create' }).click();
    await expect(docDialog).toHaveCount(0);
    await tree.getByRole('link', { name: 'E2E document' }).click();
    await expect(page).toHaveURL(/folder=.+&document=.+/);

    await page.getByRole('button', { name: 'Edit' }).click();
    await page.locator('.ql-editor[contenteditable="true"]').click();
    await page.keyboard.type('Written by the e2e run.');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('document')).toContainText('Written by the e2e run.');
    await page.reload();
    await expect(page.getByTestId('document')).toContainText('Written by the e2e run.');

    await tree.getByRole('button', { name: 'Options for E2E document' }).click();
    await page.getByRole('menuitem', { name: 'Edit document' }).click();
    const edit = page.getByRole('dialog', { name: 'Edit document' });
    await edit.getByLabel('Document name').fill('E2E document renamed');
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect(tree.getByRole('link', { name: 'E2E document renamed' })).toBeVisible();

    await tree.getByRole('button', { name: 'Options for E2E document renamed' }).click();
    await page.getByRole('menuitem', { name: 'Delete document' }).click();
    await page.locator('.info-confirm').getByRole('button', { name: 'Delete' }).click();
    await expect(tree.getByRole('link', { name: 'E2E document renamed' })).toHaveCount(0);

    await tree.getByRole('button', { name: `Options for ${folder}` }).click();
    await page.getByRole('menuitem', { name: 'Delete folder' }).click();
    await page.locator('.info-confirm').getByRole('button', { name: 'Delete' }).click();
    await expect(tree.getByRole('button', { name: folder, exact: true })).toHaveCount(0);
});

test('member sees boards without admin actions and can read docs', async ({ page }) => {
    await signIn(page, 'member');
    await page.goto('/information');
    await expect(page.getByRole('heading', { name: 'Information' })).toBeVisible();
    await page.goto('/information/boards');
    await expect(page.getByRole('heading', { name: 'Boards' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create board' })).toHaveCount(0);
    await page.goto('/information/docs');
    await expect(page.getByRole('navigation', { name: 'Docs' })).toBeVisible();
    await page.goto('/information/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
