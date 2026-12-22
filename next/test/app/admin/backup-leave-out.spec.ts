import { expect, test, type Page } from '@playwright/test';
import { adminApi, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

const tree = (page: Page) => page.locator('.bp').first();

test('Leave out and Back up change a direct file of a non-recursive selection', async ({ page }) => {
    const entry = { id: 'n0', path: '/srv/data', entryType: 0, recursive: false, enabled: true, includePatterns: ['*.txt'], excludes: [] as string[] };
    let list = [entry];
    const paths: Record<string, unknown[]> = {
        '': [{ name: 'srv', path: '/srv', isDirectory: true, hasChildren: true }],
        '/srv': [{ name: 'data', path: '/srv/data', isDirectory: true, hasChildren: true }],
        '/srv/data': ['file.txt', 'bad.log'].map(name => ({ name, path: `/srv/data/${name}`, isDirectory: false, hasChildren: false }))
    };
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/backups/entries', () => list),
        route(recorder, 'put', '/backups/entries', async request => { list = [...list, { ...await request.json(), id: 'direct' }]; return {}; }),
        route(recorder, 'patch', '/backups/entries', async request => { list = [await request.json()]; return {}; }),
        route(recorder, 'get', '/backups/tree', request => paths[new URL(request.url).searchParams.get('path') ?? ''] ?? []),
        ...adminHandlers(recorder, { runs: [] })
    ]);
    await page.goto('/admin/backups');
    await tree(page).getByRole('button', { name: 'Expand srv' }).click();
    await tree(page).getByRole('button', { name: 'Expand data' }).click();
    await tree(page).getByRole('button', { name: 'Leave out /srv/data/file.txt' }).click();
    await expect.poll(() => recorder.last('PATCH', '/backups/entries')?.body).toEqual({ ...entry, excludes: ['/srv/data/file.txt'] });
    await expect(tree(page).getByRole('button', { name: 'Leave out /srv/data/file.txt' })).toHaveCount(0);
    await tree(page).getByRole('button', { name: 'Back up /srv/data/file.txt' }).click();
    await expect.poll(() => recorder.find('PATCH', '/backups/entries').length).toBe(2);
    expect(recorder.last('PATCH', '/backups/entries')?.body).toEqual(entry);
    expect(recorder.find('PUT', '/backups/entries')).toHaveLength(0);
    await expect(tree(page).getByRole('button', { name: 'Leave out /srv/data/file.txt' })).toBeVisible();
    await tree(page).getByRole('button', { name: 'Back up /srv/data/bad.log' }).click();
    await expect.poll(() => recorder.last('PUT', '/backups/entries')?.body).toMatchObject({ path: '/srv/data/bad.log', entryType: 1, enabled: true });
    await expect(tree(page).getByRole('button', { name: 'Back up /srv/data/bad.log' })).toHaveCount(0);
    expect(recorder.find('PATCH', '/backups/entries')).toHaveLength(2);
});
