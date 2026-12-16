import { expect, test } from '@playwright/test';
import { offlineServers } from './servers-fixtures';
import { openServers } from './setup';

test('arrow keys move focus and selection through the headless clients and environment groups', async ({ page }) => {
    const { calls } = await openServers(page, 'admin', { servers: offlineServers() }, '/operations/servers?server=server-quaternary&edit=1');
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    const headless = form.getByRole('radiogroup', { name: 'Headless clients' });
    await headless.getByRole('radio', { name: '1' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(headless.getByRole('radio', { name: '2' })).toBeFocused();
    await expect(headless.getByRole('radio', { name: '2' })).toHaveAttribute('aria-checked', 'true');
    await expect(headless.getByRole('radio', { name: '2' })).toHaveAttribute('tabindex', '0');
    await expect(headless.getByRole('radio', { name: '1' })).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(headless.getByRole('radio', { name: '1' })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(headless.getByRole('radio', { name: '3' })).toHaveAttribute('aria-checked', 'true');
    const environment = form.getByRole('radiogroup', { name: 'Environment' });
    await environment.getByRole('radio', { checked: true }).focus();
    await page.keyboard.press('End');
    await expect(environment.getByRole('radio', { name: 'Dev' })).toBeFocused();
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => calls.find(call => call.method === 'PATCH')?.body).toMatchObject({ id: 'server-quaternary', numberHeadlessClients: 3, environment: 2 });
});

test('arrow keys switch the log source', async ({ page }) => {
    await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
    const sources = page.getByRole('radiogroup', { name: 'Log source' });
    await sources.getByRole('radio', { name: 'Server' }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(sources.getByRole('radio', { name: 'HC1' })).toBeFocused();
    await expect(sources.getByRole('radio', { name: 'HC1' })).toHaveAttribute('aria-checked', 'true');
});
