import { expect, test } from '@playwright/test';
import { infoState, mockInfo } from './info-mock';

const tree = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Docs' });

test('docs tree lists folders and opens a document from the url', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/docs');
    await expect(tree(page).locator('.tf')).toHaveText([/Aviation/, /Basic Training/, /Medical/, /Mission Making/, /Signals/, /SFSG/]);
    await expect(page.locator('[data-state="empty"]')).toContainText('Select a document from the left');
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await expect(page.getByRole('heading', { name: 'Casualty care SOP', level: 1 })).toBeVisible();
    await expect(page.getByTestId('document')).toContainText('Return fire and win the firefight.');
    await expect(page.getByTestId('document').locator('.crumb')).toHaveText('Medical / Casualty care SOP');
    await expect(tree(page).getByRole('link', { name: 'Casualty care SOP' })).toHaveAttribute('aria-current', 'page');
});

test('selecting a document sets folder and document params and closing clears them', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/docs');
    await tree(page).getByRole('button', { name: 'Medical', exact: true }).click();
    await tree(page).getByRole('link', { name: 'Casualty care SOP' }).click();
    await expect(page).toHaveURL(/folder=f-medical&document=d-sop/);
    await tree(page).getByRole('link', { name: 'Casualty care SOP' }).click();
    await expect(page).toHaveURL(/\/information\/docs$/);
    await tree(page).getByRole('button', { name: 'Medical', exact: true }).click();
    await expect(tree(page).getByRole('link', { name: 'Casualty care SOP' })).toHaveCount(0);
});

test('editing a document saves Quill Delta with lastKnownUpdated', async ({ page }) => {
    const { sent, state } = await mockInfo(page, 'member');
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('button', { name: 'Edit' }).click();
    const editor = page.locator('.ql-editor[contenteditable="true"]');
    await editor.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' Medics carry more.');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('document')).toContainText('Medics carry more.');
    const body = sent.find(call => call.method === 'PUT' && call.path.endsWith('/d-sop/content'))?.body as { newText: string; lastKnownUpdated: string };
    expect(body.lastKnownUpdated).toBe('2026-12-11T10:00:00Z');
    const ops = JSON.parse(body.newText).ops as { insert: string; attributes?: Record<string, unknown> }[];
    expect(ops.some(op => op.attributes?.header === 2 && op.insert === '\n')).toBe(true);
    expect(ops.map(op => op.insert).join('')).toContain('Medics carry more.');
    expect(state.docs.content['d-sop'].lastUpdated).toBe('2026-12-14T12:00:00Z');
});

test('a stale save shows the API error', async ({ page }) => {
    const { state } = await mockInfo(page, 'member');
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await expect(page.getByTestId('document')).toContainText('Return fire');
    state.docs.content['d-sop'].lastUpdated = '2026-12-13T00:00:00Z';
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Document has been updated since you last loaded it')).toBeVisible();
});

test('read-only documents and folders hide write controls', async ({ page }) => {
    const state = infoState();
    for (const folder of state.docs.folders) {
        folder.canWrite = false;
        for (const document of folder.documents) document.canWrite = false;
    }
    await mockInfo(page, 'member', state);
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await expect(page.getByTestId('document')).toContainText('Return fire');
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Options for/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Create new document in/ })).toHaveCount(0);
});

test('create a folder with viewer permissions', async ({ page }) => {
    const { sent } = await mockInfo(page, 'member');
    await page.goto('/information/docs');
    await page.getByRole('button', { name: 'Create new folder' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create new folder' });
    await expect(dialog.getByRole('button', { name: 'Create' })).toBeDisabled();
    await dialog.getByLabel('Folder name').fill('Recce');
    await dialog.getByRole('combobox', { name: 'Select units' }).click();
    await page.getByRole('option', { name: 'SFSG' }).click();
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(tree(page)).toContainText('Recce');
    const body = sent.find(call => call.method === 'POST' && call.path === '/docs/folders')?.body as Record<string, unknown>;
    expect(body).toEqual({ parent: '000000000000000000000000', name: 'Recce', owner: 'member-1', permissions: { viewers: { members: [], units: ['u-sfsg'], rank: '', expandToSubUnits: true }, collaborators: { members: [], units: [], rank: '', expandToSubUnits: true } } });
});

test('create a document in a folder inherits permissions', async ({ page }) => {
    const { sent } = await mockInfo(page, 'member');
    await page.goto('/information/docs');
    await tree(page).getByRole('button', { name: 'Create new document in Medical' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create new document' });
    await expect(dialog).toContainText('In Medical');
    await expect(dialog).toContainText('Inherited from parent');
    await dialog.getByLabel('Document name').fill('Tourniquet drill');
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(tree(page).getByRole('link', { name: 'Tourniquet drill' })).toBeVisible();
    const body = sent.find(call => call.method === 'POST' && call.path === '/docs/folders/f-medical/documents')?.body as { permissions: { viewers: unknown } };
    expect(body.permissions.viewers).toEqual({ members: [], units: [], rank: '', expandToSubUnits: true });
});

test('rename a document and delete a folder with confirmation', async ({ page }) => {
    const { sent } = await mockInfo(page, 'member');
    await page.goto('/information/docs?folder=f-medical&document=d-kit');
    await tree(page).getByRole('button', { name: 'Options for Medic kit list' }).click();
    await page.getByRole('menuitem', { name: 'Edit document' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit document' });
    await expect(dialog.getByLabel('Document name')).toHaveValue('Medic kit list');
    await dialog.getByLabel('Document name').fill('Medic kit list v2');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(tree(page).getByRole('link', { name: 'Medic kit list v2' })).toBeVisible();
    expect((sent.find(call => call.method === 'PUT' && call.path === '/docs/folders/f-medical/documents/d-kit')?.body as { name: string }).name).toBe('Medic kit list v2');

    await tree(page).getByRole('button', { name: 'Options for Medical' }).click();
    await page.getByRole('menuitem', { name: 'Delete folder' }).click();
    await expect(page.getByRole('dialog', { name: 'Delete the folder Medical?' })).toContainText(/folders.*documents|documents.*folders/);
    await page.locator('.info-confirm').getByRole('button', { name: 'Delete' }).click();
    await expect(tree(page).getByRole('button', { name: 'Medical', exact: true })).toHaveCount(0);
    await expect(page).toHaveURL(/\/information\/docs$/);
    expect(sent.some(call => call.method === 'DELETE' && call.path === '/docs/folders/f-medical')).toBe(true);
});

test('renaming the open document updates its heading and a sibling delete leaves it open', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await expect(page.getByRole('heading', { name: 'Casualty care SOP', level: 1 })).toBeVisible();
    await tree(page).getByRole('button', { name: 'Options for Casualty care SOP' }).click();
    await page.getByRole('menuitem', { name: 'Edit document' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit document' });
    await dialog.getByLabel('Document name').fill('Casualty care SOP v2');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('heading', { name: 'Casualty care SOP v2', level: 1 })).toBeVisible();
    await tree(page).getByRole('button', { name: 'Options for Medic kit list' }).click();
    await page.getByRole('menuitem', { name: 'Delete document' }).click();
    await page.locator('.info-confirm').getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL(/folder=f-medical&document=d-sop/);
    await expect(page.getByRole('heading', { name: 'Casualty care SOP v2', level: 1 })).toBeVisible();
    await expect(tree(page).getByRole('link', { name: 'Medic kit list' })).toHaveCount(0);
});

test('missing document clears the selection and shows the error', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/docs?folder=f-medical&document=nope');
    await expect(page.getByText('Document not found')).toBeVisible();
    await expect(page).toHaveURL(/\/information\/docs$/);
});

test('hiding the tree shows the table of contents', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await mockInfo(page, 'member');
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('button', { name: 'Hide docs' }).click();
    await expect(page.getByRole('navigation', { name: 'On this page' }).getByRole('button')).toHaveText(['1. Care under fire', '2. Tactical field care', '3. Kit carried by role']);
    await page.getByRole('button', { name: 'Docs' }).click();
    await expect(tree(page)).toBeVisible();
});

test('logged out visitors go to login, guests can read about', async ({ page }) => {
    await mockInfo(page, 'guest');
    await page.goto('/information/docs');
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/information/about');
    await expect(page).toHaveURL(/\/information\/about/);
    await expect(page.getByRole('heading', { name: 'Join us' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Apply to join' })).toHaveAttribute('href', '/application');
});
