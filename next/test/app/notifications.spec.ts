import { expect, test } from '@playwright/test';
import { mockApi } from './mock-api';

const bell = (page: import('@playwright/test').Page) => page.getByRole('button', { name: /^Notifications/ });
const panel = (page: import('@playwright/test').Page) => page.getByRole('dialog', { name: 'Notifications' });

test('notifications load, mark read, arrive live, clear and open their link', async ({ page }) => {
    const { calls, hubs } = await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect(bell(page)).toHaveAccessibleName('Notifications, 2 new');
    await bell(page).click();
    await expect(panel(page).getByTestId('notification')).toHaveCount(5);
    await expect.poll(() => calls.filter(call => call === 'POST /notifications/read').length).toBe(1);
    await expect(bell(page)).toHaveAccessibleName('Notifications');

    await expect.poll(() => hubs.connected('notifications')).toBe(true);
    hubs.send('notifications', 'ReceiveNotification', { id: 'n6', icon: 'event', message: 'Iron Wake 2 has been published', link: '/operations/campaigns', read: false, timestamp: new Date().toISOString() });
    await expect(panel(page).getByTestId('notification')).toHaveCount(6);
    await expect(panel(page).getByTestId('notification').first()).toContainText('Iron Wake 2 has been published');
    await expect(bell(page)).toHaveAccessibleName('Notifications, 1 new');

    await panel(page).getByTestId('notification').nth(5).getByRole('button', { name: 'Clear notification' }).click();
    await expect(panel(page).getByTestId('notification')).toHaveCount(5);
    expect(calls).toContain('POST /notifications/clear');

    await panel(page).getByRole('button', { name: /Iron Wake 2 has been published/ }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns$/);
    await expect(panel(page)).toHaveCount(0);
    await bell(page).click();
    await expect(panel(page).getByTestId('notification')).toHaveCount(4);

    hubs.send('notifications', 'ReceiveClear', ['n1', 'n2']);
    await expect(panel(page).getByTestId('notification')).toHaveCount(2);
    await panel(page).getByRole('button', { name: /Clear all/ }).click();
    await expect(panel(page)).toContainText('No notifications');
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
});

test('each hub has one shared connection that reconnects, resubscribes and reloads', async ({ page }) => {
    const { calls, hubs } = await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect.poll(() => hubs.connected('notifications') && hubs.connected('utility')).toBe(true);
    expect([...hubs.negotiated].sort()).toEqual(['account', 'notifications', 'teamspeakClients', 'utility']);
    const loads = calls.filter(call => call === 'GET /notifications').length;
    hubs.drop('notifications');
    await expect.poll(() => hubs.negotiated.filter(name => name === 'notifications').length).toBe(2);
    await expect.poll(() => hubs.connected('notifications')).toBe(true);
    await expect.poll(() => calls.filter(call => call === 'GET /notifications').length).toBe(loads + 1);
    hubs.send('notifications', 'ReceiveNotification', { id: 'n7', icon: 'event', message: 'Reconnected message', link: null, read: false, timestamp: new Date().toISOString() });
    await expect(bell(page)).toHaveAccessibleName('Notifications, 3 new');
});

test('dismissing the bell with Escape before two seconds cancels mark-read', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect(bell(page)).toHaveAccessibleName('Notifications, 2 new');
    await bell(page).click();
    await expect(panel(page).getByTestId('notification')).toHaveCount(5);
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
    await page.waitForTimeout(2300);
    expect(calls.filter(call => call === 'POST /notifications/read')).toEqual([]);
    await expect(bell(page)).toHaveAccessibleName('Notifications, 2 new');
});
