import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('generating voice statuses do not inherit loading-panel spacing', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/ops/npcs/Mobile-90-Phone-NPC-voice', 375, 812, false);
    const spinner = page.locator('.mc.gen .spin').first();
    await expect(spinner).toHaveCSS('margin-top', '0px');
    await expect(spinner).toHaveCSS('margin-bottom', '0px');
    await expect(page.locator('.pm4 > div').filter({ hasText: 'Angry' })).toHaveCSS('height', '58px');
    await context.close();
});

test('mission picker filters missions and chooses one with the keyboard', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/ops/servers/Ops-52-Server-offline', 1440, 900, false);
    await page.getByRole('combobox', { name: 'Mission' }).click();
    const input = page.getByRole('combobox', { name: 'Mission' });
    await expect(page.getByRole('listbox', { name: 'Missions' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Launch' })).toBeDisabled();
    await input.fill('zzzz-no-mission');
    await expect(page.getByRole('option')).toHaveCount(0);
    await input.fill('');
    const first = await page.getByRole('option').first().locator('b').textContent();
    await input.press('Enter');
    await expect(page.getByRole('listbox', { name: 'Missions' })).toHaveCount(0);
    await expect(page.getByRole('combobox', { name: 'Mission' })).toContainText(first!);
    await expect(page.getByRole('button', { name: 'Launch' })).toBeEnabled();
    await context.close();
});

test('stopping a running server asks for confirmation and cancel keeps it running', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/ops/servers/Ops-56-Server-log', 1440, 900, false);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeEnabled();
    await context.close();
});

test('kill all asks for confirmation before killing every Arma instance', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/ops/servers/Ops-17-Servers', 1440, 900, false);
    await page.getByRole('button', { name: 'Kill 5 Arma instances' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Kill all 5 Arma instances');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await context.close();
});

test('add server form edits fields, reveals passwords and picks headless clients', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/ops/servers/Ops-18-Add-server', 1440, 900, false);
    const password = page.getByLabel('Server password', { exact: true });
    expect((await password.boundingBox())!.width).toBeGreaterThan(100);
    await password.click();
    await expect(password).toBeFocused();
    await password.fill('secret');
    await expect(password).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show Server password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await expect(password).toHaveValue('secret');
    const three = page.getByRole('radiogroup', { name: 'Headless clients' }).getByRole('radio', { name: '3', exact: true });
    await three.click();
    await expect(three).toHaveAttribute('aria-checked', 'true');
    await page.getByLabel('Filter mods').fill('uksf_ace');
    const boxes = page.getByRole('checkbox');
    await expect(boxes.first()).toBeVisible();
    for (const name of await boxes.evaluateAll(items => items.map(item => item.getAttribute('aria-label') ?? ''))) expect(name).toContain('uksf_ace');
    await context.close();
});

test('NPC voice filter narrows the list', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/ops/npcs/Ops-14-NPCs', 1440, 900, false);
    const filter = page.getByLabel('Filter voices');
    await filter.fill('zzzz-no-voice');
    await expect(page.locator('[href^="#voice-"]')).toHaveCount(0);
    await filter.fill('farid');
    await expect(page.locator('[href^="#voice-"]')).toHaveCount(1);
    await context.close();
});

test('log search steps between matches', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/ops/servers/Ops-56-Server-log', 1440, 900, false);
    const count = page.locator('.lgt .cnt');
    await expect(count).toHaveText('3 of 41');
    await page.getByRole('button', { name: 'Next match' }).click();
    await expect(count).toHaveText('4 of 41');
    await page.getByRole('button', { name: 'Previous match' }).click();
    await expect(count).toHaveText('3 of 41');
    await context.close();
});
