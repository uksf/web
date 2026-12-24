import { expect, test } from '@playwright/test';
import { cacheDirFor, portOf } from '../scripts/board.mjs';
import { renderPage } from './render';

test('button heights follow pick 8B', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/_gallery', 1280, 900, false);
    const height = (variant: string) => page.locator(`.ui-btn.${variant}`).first().evaluate(element => getComputedStyle(element).height);
    expect(await height('hero')).toBe('42px');
    expect(await height('primary')).toBe('36px');
    expect(await height('quiet')).toBe('36px');
    expect(await height('danger')).toBe('36px');
    expect(await height('danger-fill')).toBe('36px');
    await context.close();
});

test('phone profile menu fixture shows Home without changing normal phone Home', async ({ browser }) => {
    const menu = await renderPage(browser, '/home/phone-profile-menu', 375, 812, false);
    await expect(menu.page.locator('.qmn .qwho b')).toHaveText('SqnLdr.Hartley.J');
    await expect(menu.page.locator('.qmn a')).toHaveText(['personProfile', 'event_busyNew LOA', 'logoutSign out']);
    await expect(menu.page.locator('.hero h1')).toHaveText('Iron Wake 2');
    const bounds = await menu.page.locator('.qmn').boundingBox();
    expect(bounds).toMatchObject({ x: 113, y: 56, width: 250 });
    await menu.context.close();
    const home = await renderPage(browser, '/home/Mobile-12-Phone-Home', 375, 812, false);
    await expect(home.page.locator('.qmn')).toHaveCount(0);
    await home.context.close();
});

test('applicant profile exposes connection controls and account links', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/profile/applicant', 1440, 920, false);
    await expect(page.getByRole('heading', { name: 'Tom Mercer' })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Connect' })).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Add a passkey' })).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Change name' })).toHaveAttribute('href', '/profile/change-name');
    await context.close();
});

test('profile settings toggle independently', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/profile/mine', 1440, 2900, false);
    const email = page.getByRole('checkbox', { name: 'Email notifications' });
    const teamspeak = page.getByRole('checkbox', { name: 'TeamSpeak notifications' });
    await expect(email).toHaveAttribute('aria-checked', 'true');
    await email.click();
    await expect(email).toHaveAttribute('aria-checked', 'false');
    await expect(teamspeak).toHaveAttribute('aria-checked', 'true');
    await context.close();
});

test('change name previews edits and submits the form', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/profile/change-name', 1440, 1000, false);
    await page.getByLabel('First name').fill('Alice');
    await page.getByLabel('Last name').fill('Smith');
    await expect(page.locator('.dlg p b')).toHaveText('SqnLdr.Smith.A');
    await page.getByRole('button', { name: 'Change name' }).click();
    await expect(page).toHaveURL(/\/profile\/mine$/);
    await context.close();
});

test('rich text editor applies bold to typed text in its Delta', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/information/docs/editing', 1440, 900, false);
    const paragraph = page.locator('.ql-editor > p').first();
    await paragraph.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' testword');
    await page.keyboard.press('Control+Shift+ArrowLeft');
    await page.getByRole('button', { name: 'format_bold' }).click();
    const ops = await page.evaluate(async path => {
        const { default: Quill } = await import(path);
        return Quill.find(document.querySelector('.rich-text-editor')).getContents().ops;
    }, `/${cacheDirFor(portOf(page.url()))}/deps/quill.js`);
    expect(ops).toContainEqual({ insert: 'testword', attributes: { bold: true } });
    await context.close();
});

test('rich text editor accepts text after a table', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/information/docs/editing', 1440, 900, false);
    await page.locator('.ql-editor td').last().click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type('After table');
    await expect(page.locator('.ql-editor > p').last()).toHaveText('After table');
    await context.close();
});

test('phone section tabs keep the active tab in view', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/_gallery', 375, 900, false);
    const row = page.locator('.ui-gallery-tabs .ui-tabs');
    const active = row.locator('[aria-selected="true"]');
    await expect(active).toHaveText('Training');
    const box = await active.evaluate(element => {
        const scroller = element.parentElement!;
        const tab = element.getBoundingClientRect();
        const frame = scroller.getBoundingClientRect();
        return { tabLeft: tab.left, tabRight: tab.right, boxLeft: frame.left, boxRight: frame.right, scroll: scroller.scrollLeft, client: scroller.clientWidth, scrollWidth: scroller.scrollWidth };
    });
    const inside = box.tabLeft >= box.boxLeft - 1 && box.tabRight <= box.boxRight + 1;
    expect(inside, JSON.stringify(box)).toBe(true);
    await context.close();
});

test('TeamSpeak select opens and closes with the keyboard', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/profile/teamspeak-select', 1440, 1000, false);
    const select = page.getByRole('combobox', { name: 'TeamSpeak name' });
    await expect(select).toHaveText('SqnLdr.Hartley.Jexpand_more');
    await select.focus();
    await select.press('ArrowDown');
    await expect(select).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('option', { name: 'SqnLdr.Hartley.J' })).toHaveAttribute('aria-selected', 'true');
    await select.press('Enter');
    await expect(select).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await context.close();
});
