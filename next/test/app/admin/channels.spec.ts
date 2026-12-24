import { expect, test } from '@playwright/test';
import { adminApi, apiError, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';
import { channelItems } from './page-fixtures';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

test('Channels load from the API and the first channel opens with a preview', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => adminHandlers(recorder));
    await page.goto('/admin/channels');
    await expect(page.locator('.cla')).toHaveCount(3);
    await expect(page.locator('.cla').first()).toHaveText('LobbyPublished 10 Nov 2026, 20:00');
    await expect(page.locator('.cla').nth(2)).toContainText('Not published');
    await expect(page.locator('.cph')).toContainText('Lobby');
    await expect(page.locator('.kv2')).toContainText('710495901340139652');
    await expect(page.locator('.pvh').last()).toContainText('Preview · 3 messages');
    expect(recorder.find('GET', '/discord/channelContents')).toHaveLength(1);
});

test('Editing content updates the preview and Save sends PUT with the channel', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'put', '/discord/channelContents/:id', request => request.json().then(body => ({ ...channelItems[2], ...(body as object) }))), ...adminHandlers(recorder)]);
    await page.goto('/admin/channels');
    await page.getByRole('button', { name: /Server info/ }).click();
    await page.getByRole('textbox', { name: 'Content' }).fill('## Servers\n---\nMain on **Saturday**');
    await expect(page.locator('.pvh').last()).toContainText('Preview · 2 messages');
    await expect(page.locator('.dmb b')).toHaveText('Saturday');
    await page.getByRole('textbox', { name: 'Name' }).fill('Server times');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(() => recorder.last('PUT', '/discord/channelContents/c2')?.body).toEqual({ channelId: '710495901340140212', name: 'Server times', content: '## Servers\n---\nMain on **Saturday**' });
    await expect(page.locator('.cla').nth(2)).toContainText('Server times');
    await expect(page.getByRole('dialog', { name: 'Channel content saved' })).toBeVisible();
});

test('Save and publish saves first, then publishes, and shows the published date', async ({ page }) => {
    const order: string[] = [];
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'put', '/discord/channelContents/:id', () => { order.push('save'); return channelItems[2]; }),
        route(recorder, 'post', '/discord/channelContents/:id/publish', () => { order.push('publish'); return { ...channelItems[2], publishedAt: '2026-12-12T20:30:00Z', messageIds: ['m1'] }; }),
        ...adminHandlers(recorder)
    ]);
    await page.goto('/admin/channels');
    await page.getByRole('button', { name: /Server info/ }).click();
    await page.getByRole('button', { name: 'Save and publish' }).click();
    await expect(page.locator('.cph .pill')).toHaveText('checkPublished 12 Dec 2026, 20:30');
    await expect(page.getByRole('dialog', { name: 'Published to Discord' })).toBeVisible();
    expect(order).toEqual(['save', 'publish']);
    expect(recorder.last('POST', '/discord/channelContents/c2/publish')?.body).toEqual({});
});

test('A failed publish shows the API error', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'put', '/discord/channelContents/:id', channelItems[0]), route(recorder, 'post', '/discord/channelContents/:id/publish', () => apiError('Missing permission to post in that channel')), ...adminHandlers(recorder)]);
    await page.goto('/admin/channels');
    await page.getByRole('button', { name: 'Save and publish' }).click();
    await expect(page.getByRole('dialog')).toContainText('Missing permission to post in that channel');
});

test('Adding a channel posts the form and opens the new channel', async ({ page }) => {
    const created = { id: 'c9', channelId: '123456789012345678', name: 'Rules', content: '## Rules', messageIds: [], publishedAt: null };
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'post', '/discord/channelContents', created), ...adminHandlers(recorder)]);
    await page.goto('/admin/channels');
    await page.locator('.add10').getByRole('button', { name: 'Add channel' }).click();
    await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
    await page.getByRole('textbox', { name: 'Channel ID' }).fill('123456789012345678');
    await page.getByRole('textbox', { name: 'Name' }).fill('Rules');
    await page.getByRole('textbox', { name: 'Content' }).fill('## Rules');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect.poll(() => recorder.last('POST', '/discord/channelContents')?.body).toEqual({ channelId: '123456789012345678', name: 'Rules', content: '## Rules' });
    await expect(page.locator('.cla')).toHaveCount(4);
    await expect(page.locator('.cph')).toContainText('Rules');
});

test('Channels on a phone pick the channel from a menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await adminApi(page, recorder => adminHandlers(recorder));
    await page.goto('/admin/channels');
    await page.getByRole('combobox', { name: 'Channel' }).click();
    await page.getByRole('option', { name: 'Joining info' }).click();
    await expect(page.locator('.cph')).toContainText('Joining info');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('Add channel on a phone keeps the channel menu and can be cancelled', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await adminApi(page, recorder => adminHandlers(recorder));
    await page.goto('/admin/channels');
    await expect(page.locator('.cph')).toContainText('Lobby');
    await page.getByRole('button', { name: 'Add channel' }).click();
    await expect(page.getByRole('heading', { name: 'Add channel' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Channel' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('.cph')).toContainText('Lobby');
    await expect(page.getByRole('heading', { name: 'Add channel' })).toHaveCount(0);
});

test('Channels on a phone keep Save inside the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await adminApi(page, recorder => adminHandlers(recorder));
    await page.goto('/admin/channels');
    const save = page.getByRole('button', { name: 'Save', exact: true });
    await expect(save).toBeVisible();
    const box = await save.boundingBox();
    expect(box, 'Save has no box').toBeTruthy();
    expect(box!.x + box!.width, `Save ends at ${box!.x + box!.width}`).toBeLessThanOrEqual(320);
});

test('Channels that fail to load show the failed state', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/discord/channelContents', () => apiError('Server error', 500)), ...adminHandlers(recorder)]);
    await page.goto('/admin/channels');
    await expect(page.getByText('The channels did not load')).toBeVisible();
});
