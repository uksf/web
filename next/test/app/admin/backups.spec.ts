import { expect, test, type Page } from '@playwright/test';
import { adminApi, apiError, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';
import { entries, failedRun, runningRun, runs } from './page-fixtures';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

const tree = (page: Page) => page.locator('.bp').first();
const selection = (page: Page) => page.locator('.bk2');

async function openArma(page: Page) {
    await tree(page).getByRole('button', { name: 'Expand C:\\' }).click();
    await tree(page).getByRole('button', { name: 'Expand Server' }).click();
    await tree(page).getByRole('button', { name: 'Expand Arma' }).click();
}

test('Backups load the runs, the drive tree and the selection', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => adminHandlers(recorder, { runs: [failedRun, ...runs] }));
    await page.goto('/admin/backups');
    await expect(page.locator('.rt .rw')).toHaveCount(6);
    await expect(page.locator('.rw.fail')).toContainText('Google Drive upload failed: invalid_grant');
    await expect(page.locator('.rt .rw').nth(1)).toContainText('26 Oct 2026, 03:59uksf-backup-20261026-025959.zip.enc981 files1,676.1 MB');
    await expect(tree(page).locator('.tr2')).toHaveCount(8);
    expect(recorder.last('GET', '/backups/tree')?.query).toEqual({});
    await openArma(page);
    expect(recorder.last('GET', '/backups/tree')?.query).toEqual({ path: 'C:\\Server\\Arma' });
    await expect(tree(page).getByRole('button', { name: 'Stop backing up C:\\Server\\Arma\\configs' })).toBeVisible();
    await expect(tree(page).getByRole('button', { name: 'Back up C:\\Server\\Arma\\mpmissions' })).toBeVisible();
    await expect(selection(page).locator('h3')).toHaveText('Backed up (3)');
    await expect(selection(page).locator('.rl')).toHaveText(['*.Arma3Profileclose', '*.varsclose', 'html\\close', 'logs\\close', 'temp\\close']);
});

test('Backing up a folder from the tree sends PUT and reloads the selection', async ({ page }) => {
    let list = entries;
    const added = { id: 'b9', path: 'C:\\Server\\Arma\\mpmissions', entryType: 0, recursive: true, enabled: true, includePatterns: [], excludes: [] };
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/backups/entries', () => list), route(recorder, 'put', '/backups/entries', () => { list = [...entries, added]; return added; }), ...adminHandlers(recorder)]);
    await page.goto('/admin/backups');
    await openArma(page);
    await tree(page).getByRole('button', { name: 'Back up C:\\Server\\Arma\\mpmissions' }).click();
    await expect.poll(() => recorder.last('PUT', '/backups/entries')?.body).toEqual({ path: 'C:\\Server\\Arma\\mpmissions', entryType: 0, recursive: true, includePatterns: [], excludes: [], enabled: true });
    await expect(selection(page).locator('h3')).toHaveText('Backed up (4)');
    await expect(tree(page).getByRole('button', { name: 'Stop backing up C:\\Server\\Arma\\mpmissions' })).toBeVisible();
});

test('Stopping a selection asks first, then sends DELETE', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'delete', '/backups/entries/:id', {}), ...adminHandlers(recorder)]);
    await page.goto('/admin/backups');
    await selection(page).getByRole('button', { name: 'Stop backing up C:\\Server\\Arma\\configs' }).click();
    const dialog = page.getByRole('dialog', { name: 'Stop backing up' });
    await expect(dialog).toContainText("Stop backing up 'C:\\Server\\Arma\\configs'?");
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect(recorder.find('DELETE', '/backups/entries/b0')).toHaveLength(0);
    await selection(page).getByRole('button', { name: 'Stop backing up C:\\Server\\Arma\\configs' }).click();
    await dialog.getByRole('button', { name: 'Stop backing up' }).click();
    await expect.poll(() => recorder.find('DELETE', '/backups/entries/b0')).toHaveLength(1);
});

test('Settings and rules send PATCH with the changed entry', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'patch', '/backups/entries', {}), ...adminHandlers(recorder)]);
    await page.goto('/admin/backups');
    const nginx = selection(page).locator('.en').nth(2);
    await nginx.getByRole('switch', { name: 'In the nightly run' }).click();
    await expect.poll(() => recorder.last('PATCH', '/backups/entries')?.body).toEqual({ ...entries[2], enabled: false });
    await nginx.getByRole('checkbox', { name: 'Include subfolders' }).click();
    await expect.poll(() => recorder.find('PATCH', '/backups/entries')).toHaveLength(2);
    expect(recorder.last('PATCH', '/backups/entries')?.body).toEqual({ ...entries[2], recursive: false });
    await nginx.getByRole('button', { name: 'Add rule' }).click();
    await nginx.getByRole('textbox', { name: 'New rule' }).fill('!*.log');
    await nginx.getByRole('textbox', { name: 'New rule' }).press('Enter');
    await expect.poll(() => recorder.find('PATCH', '/backups/entries')).toHaveLength(3);
    expect(recorder.last('PATCH', '/backups/entries')?.body).toEqual({ ...entries[2], excludes: [...entries[2].excludes, '*.log'] });
    await nginx.getByRole('button', { name: 'Remove logs\\' }).click();
    await expect.poll(() => recorder.find('PATCH', '/backups/entries')).toHaveLength(4);
    expect(recorder.last('PATCH', '/backups/entries')?.body).toEqual({ ...entries[2], excludes: ['html\\', 'temp\\'] });
});

test('A rejected change shows the API error', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'patch', '/backups/entries', () => apiError('That path is not allowed')), ...adminHandlers(recorder)]);
    await page.goto('/admin/backups');
    await selection(page).locator('.en').first().getByRole('switch', { name: 'In the nightly run' }).click();
    await expect(page.getByRole('dialog')).toContainText('That path is not allowed');
});

test('Run backup now asks first, posts, and polls the runs while one is running', async ({ page }) => {
    let list: unknown[] = runs;
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/backups/runs', () => list),
        route(recorder, 'post', '/backups/run', () => { list = [runningRun, ...runs]; return {}; }),
        ...adminHandlers(recorder)
    ]);
    await page.clock.install();
    await page.goto('/admin/backups');
    await page.getByRole('button', { name: 'Run backup now' }).click();
    const dialog = page.getByRole('dialog', { name: 'Run backup now' });
    await expect(dialog).toContainText('This dumps mongo, builds the archive and uploads it.');
    await dialog.getByRole('button', { name: 'Run backup' }).click();
    await expect.poll(() => recorder.last('POST', '/backups/run')?.body).toEqual({});
    await expect(page.getByRole('button', { name: 'Running…' })).toBeDisabled();
    await expect(page.locator('.rt .rw')).toHaveCount(6);
    const before = recorder.find('GET', '/backups/runs').length;
    list = [{ ...runningRun, state: 1, archiveName: 'uksf-backup-20261028-025959.zip.enc', fileCount: 990, archiveBytes: 1700 * 1024 * 1024, driveFileId: 'drive28' }, ...runs];
    await page.clock.runFor(5000);
    await expect.poll(() => recorder.find('GET', '/backups/runs').length).toBeGreaterThan(before);
    await expect(page.getByRole('button', { name: 'Run backup now' })).toBeEnabled();
    await expect(page.locator('.rt .rw').first()).toContainText('990 files');
    const settled = recorder.find('GET', '/backups/runs').length;
    await page.clock.runFor(15000);
    expect(recorder.find('GET', '/backups/runs').length).toBe(settled);
    await expect(page.getByRole('button', { name: /cancel/i })).toHaveCount(0);
});

test('No runs and an empty selection show their empty states', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/backups/entries', []), ...adminHandlers(recorder, { runs: [] })]);
    await page.goto('/admin/backups');
    await expect(page.getByText('No backup runs yet')).toBeVisible();
    await expect(page.getByText('Nothing is backed up yet')).toBeVisible();
});

test('A backup selection that fails to load shows the failed state', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/backups/entries', () => apiError('Server error', 500)), ...adminHandlers(recorder)]);
    await page.goto('/admin/backups');
    await expect(page.getByText('Could not load the backup selection')).toBeVisible();
});
