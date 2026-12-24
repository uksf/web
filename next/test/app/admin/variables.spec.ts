import { expect, test } from '@playwright/test';
import { adminApi, apiError, route } from './admin-mocks';
import { variableItems } from './page-fixtures';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

const rows = (page: import('@playwright/test').Page) => page.locator('.lt .vr');

test('Variables load grouped by key prefix and a group shows its keys', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems)]);
    await page.goto('/admin/variables');
    await expect(page.locator('.gl button')).toHaveCount(19);
    await expect(page.locator('.gl button.on')).toHaveText('BUILD');
    await page.getByRole('button', { name: 'DISCORD', exact: true }).click();
    await expect(rows(page)).toHaveCount(3);
    await expect(rows(page).first()).toContainText('DISCORD_BOT_ACCOUNT_ID734481066514400dde925066');
    expect(recorder.find('GET', '/variables')).toHaveLength(1);
});

test('Find matches keys and values across groups', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems)]);
    await page.goto('/admin/variables');
    await page.getByRole('textbox', { name: 'Find a key or value' }).fill('weekly');
    await expect(page.locator('.vg')).toHaveText('Matching "weekly"');
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('DISCORD_FILTER_WEEKLY_EVENTS');
    await page.getByRole('textbox', { name: 'Find a key or value' }).fill('nothing-here');
    await expect(page.getByText('No variables match')).toBeVisible();
});

test('Adding a variable checks the key, sends PUT and reloads the list', async ({ page }) => {
    let list = variableItems;
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/variables', () => list),
        route(recorder, 'post', '/variables/:key', (_, params) => list.find(item => item.key === params.key) ?? null),
        route(recorder, 'put', '/variables', () => { list = [...variableItems, { key: 'BUILD_NEW', item: 'value' }]; return {}; })
    ]);
    await page.goto('/admin/variables');
    await page.getByRole('textbox', { name: 'Key', exact: true }).fill('DISCORD_CONNECTION_LOGGING');
    await expect(page.getByText('That key is already in use')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add variable' })).toBeDisabled();
    expect(recorder.last('POST', '/variables/DISCORD_CONNECTION_LOGGING')).toBeTruthy();
    await page.getByRole('textbox', { name: 'Key', exact: true }).fill('BUILD_NEW');
    await page.getByRole('textbox', { name: 'Item' }).fill('value');
    await expect(page.getByText('That key is already in use')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add variable' }).click();
    await expect.poll(() => recorder.last('PUT', '/variables')?.body).toEqual({ key: 'BUILD_NEW', item: 'value' });
    await expect(rows(page).filter({ hasText: 'BUILD_NEW' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Key', exact: true })).toHaveValue('');
    expect(recorder.find('GET', '/variables')).toHaveLength(2);
});

test('A failed add shows the API error', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems), route(recorder, 'post', '/variables/:key', null), route(recorder, 'put', '/variables', () => apiError('Item is not valid JSON'))]);
    await page.goto('/admin/variables');
    await page.getByRole('textbox', { name: 'Key', exact: true }).fill('BUILD_BAD');
    await page.getByRole('textbox', { name: 'Item' }).fill('{');
    await page.getByRole('button', { name: 'Add variable' }).click();
    await expect(page.getByText('Item is not valid JSON')).toBeVisible();
});

test('Editing a value sends PATCH and shows the returned list; Escape cancels', async ({ page }) => {
    const edited = variableItems.map(item => item.key === 'DISCORD_CONNECTION_LOGGING' ? { ...item, item: 'true' } : item);
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems), route(recorder, 'patch', '/variables', edited)]);
    await page.goto('/admin/variables');
    await page.getByRole('button', { name: 'DISCORD', exact: true }).click();
    await page.getByRole('button', { name: 'Edit DISCORD_CONNECTION_LOGGING' }).click();
    const input = page.getByRole('textbox', { name: 'Value of DISCORD_CONNECTION_LOGGING' });
    await expect(input).toHaveValue('false');
    await input.press('Escape');
    await expect(input).toHaveCount(0);
    await page.getByRole('button', { name: 'Edit DISCORD_CONNECTION_LOGGING' }).click();
    await input.fill('true');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => recorder.last('PATCH', '/variables')?.body).toEqual({ key: 'DISCORD_CONNECTION_LOGGING', item: 'true' });
    await expect(rows(page).filter({ hasText: 'DISCORD_CONNECTION_LOGGING' })).toContainText('true');
});

test('Deleting asks first, then sends DELETE and shows the returned list', async ({ page }) => {
    const remaining = variableItems.filter(item => item.key !== 'DISCORD_FILTER_WEEKLY_EVENTS');
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems), route(recorder, 'delete', '/variables/:key', remaining)]);
    await page.goto('/admin/variables');
    await page.getByRole('button', { name: 'DISCORD', exact: true }).click();
    await page.getByRole('button', { name: 'Delete DISCORD_FILTER_WEEKLY_EVENTS' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete the variable DISCORD_FILTER_WEEKLY_EVENTS?' });
    await expect(dialog).toContainText('Anything that reads this variable stops working until you add it again');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    expect(recorder.find('DELETE', '/variables/DISCORD_FILTER_WEEKLY_EVENTS')).toHaveLength(0);
    await page.getByRole('button', { name: 'Delete DISCORD_FILTER_WEEKLY_EVENTS' }).click();
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await expect.poll(() => recorder.find('DELETE', '/variables/DISCORD_FILTER_WEEKLY_EVENTS')).toHaveLength(1);
    await expect(rows(page)).toHaveCount(2);
});

test('Variables on a phone pick the group from a menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems)]);
    await page.goto('/admin/variables');
    await page.getByRole('combobox', { name: 'Group' }).click();
    await page.getByRole('option', { name: 'DISCORD' }).click();
    await expect(rows(page)).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('Add stays disabled until the key check succeeds, and a failed check can be retried', async ({ page }) => {
    let fail = false;
    let release = () => undefined as void;
    let held = new Promise<void>(resolve => { release = resolve; });
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/variables', variableItems),
        route(recorder, 'post', '/variables/:key', async () => { await held; return fail ? apiError('Variables unavailable', 500) : null; }),
        route(recorder, 'put', '/variables', {})
    ]);
    await page.clock.install();
    await page.goto('/admin/variables');
    await page.getByRole('textbox', { name: 'Key', exact: true }).fill('BUILD_NEW');
    await page.getByRole('textbox', { name: 'Item' }).fill('value');
    await page.clock.runFor(100);
    expect(recorder.find('POST', '/variables/BUILD_NEW'), 'check ran during the debounce').toHaveLength(0);
    await expect(page.getByRole('button', { name: 'Add variable' })).toBeDisabled();
    expect(recorder.find('PUT', '/variables')).toHaveLength(0);
    fail = true;
    await page.clock.runFor(200);
    await expect.poll(() => recorder.find('POST', '/variables/BUILD_NEW')).toHaveLength(1);
    release();
    await expect(page.getByRole('alert')).toContainText('Variables unavailable');
    await expect(page.getByRole('button', { name: 'Add variable' })).toBeDisabled();
    fail = false;
    held = new Promise<void>(resolve => { release = resolve; });
    await page.getByRole('button', { name: 'Retry' }).click();
    release();
    await expect(page.getByRole('button', { name: 'Add variable' })).toBeEnabled();
});

test('Variables that fail to load show the failed state', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', () => apiError('Server error', 500))]);
    await page.goto('/admin/variables');
    await expect(page.getByText('The variables did not load')).toBeVisible();
});

const typed = [{ key: 'BUILD_FLAGS', item: { enabled: true, count: 2 } }, { key: 'BUILD_LIMIT', item: 4 }];

test('an unchanged object value is saved as the original object', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/variables', typed), route(recorder, 'patch', '/variables', typed)]);
    await page.goto('/admin/variables');
    await page.getByRole('button', { name: 'Edit BUILD_FLAGS' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => recorder.last('PATCH', '/variables')?.body).toEqual({ key: 'BUILD_FLAGS', item: { enabled: true, count: 2 } });
});

test('an unchanged number value is saved as the original number', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/variables', typed), route(recorder, 'patch', '/variables', typed)]);
    await page.goto('/admin/variables');
    await page.getByRole('button', { name: 'Edit BUILD_LIMIT' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => recorder.last('PATCH', '/variables')?.body).toEqual({ key: 'BUILD_LIMIT', item: 4 });
});

test('edited object text is parsed before it is saved', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/variables', typed), route(recorder, 'patch', '/variables', typed)]);
    await page.goto('/admin/variables');
    await page.getByRole('button', { name: 'Edit BUILD_FLAGS' }).click();
    await page.getByRole('textbox', { name: 'Value of BUILD_FLAGS' }).fill('{"enabled":false}');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => recorder.last('PATCH', '/variables')?.body).toEqual({ key: 'BUILD_FLAGS', item: { enabled: false } });
});

test('invalid JSON is refused and the editor stays open', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/variables', typed), route(recorder, 'patch', '/variables', typed)]);
    await page.goto('/admin/variables');
    await page.getByRole('button', { name: 'Edit BUILD_FLAGS' }).click();
    await page.getByRole('textbox', { name: 'Value of BUILD_FLAGS' }).fill('{');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Item is not valid JSON')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Value of BUILD_FLAGS' })).toHaveValue('{');
    expect(recorder.find('PATCH', '/variables')).toHaveLength(0);
});

test('a failed key check keeps Add disabled', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/variables', typed),
        route(recorder, 'post', '/variables/:key', () => apiError('check failed', 500))
    ]);
    await page.goto('/admin/variables');
    await page.getByRole('textbox', { name: 'Key', exact: true }).fill('BUILD_NEW');
    await expect.poll(() => recorder.last('POST', '/variables/BUILD_NEW')?.body).toEqual({});
    await page.getByRole('textbox', { name: 'Item' }).fill('value');
    await expect(page.getByRole('button', { name: 'Add variable' })).toBeDisabled();
});
