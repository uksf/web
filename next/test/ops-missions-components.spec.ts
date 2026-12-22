import { expect, test } from '@playwright/test';
import { renderPage } from './render';
import { captureBoardPosition } from './capture-steps';

test('launch checkbox toggles by click and Space', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/operations/Ops-23-New-mission', 1440, 860, false);
    const box = page.getByRole('checkbox', { name: 'Launch by itself at the scheduled time' });
    await expect(box).toHaveAttribute('aria-checked', 'false');
    await box.click();
    await expect(box).toHaveAttribute('aria-checked', 'true');
    await expect(box.locator('.bx')).toHaveClass('bx on');
    await box.press('Space');
    await expect(box).toHaveAttribute('aria-checked', 'false');
    await context.close();
});

test('group by map switch and file segments respond to keys', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/operations/Mobile-88-Phone-Missions', 375, 1420, false);
    const archived = page.getByRole('radio', { name: /Archived/ });
    await archived.click();
    await expect(archived).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('radio', { name: /Active/ })).toHaveAttribute('aria-checked', 'false');
    await context.close();
    const desk = await renderPage(browser, '/operations/Ops-12-Missions', 1440, 960, false);
    const grouping = desk.page.getByRole('switch', { name: 'Group by map' });
    await expect(grouping).toHaveAttribute('aria-checked', 'false');
    await grouping.press('Space');
    await expect(grouping).toHaveAttribute('aria-checked', 'true');
    await desk.context.close();
});

test('mission files use window scrolling with a sticky toolbar and header', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/operations/Ops-47-Missions-scrolled', 1440, 900, false);
    const table = page.getByLabel('Archived mission files');
    const toolbar = page.locator('.mission-files-page .mtb');
    const header = table.locator('.tr.th');
    await expect(page.getByRole('button', { name: 'Back to top' })).toHaveCount(0);
    const chrome = page.locator('.vh-h');
    await expect(chrome).toHaveCSS('position', 'sticky');
    await expect(chrome).toHaveCSS('z-index', '4');
    await expect(page.locator('#ops-root .gr')).toHaveCSS('z-index', '5');
    await expect(chrome).toHaveCSS('background-color', 'rgb(12, 11, 9)');
    expect(await table.evaluate(element => getComputedStyle(element).overflowY)).toBe('visible');
    await table.evaluate(element => { element.scrollTop = 200; });
    expect(await table.evaluate(element => element.scrollTop)).toBe(0);
    await captureBoardPosition(page, 'Ops-47-Missions-scrolled');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(600);
    const tableBox = await table.boundingBox();
    const uploadBox = await page.getByRole('button', { name: 'Upload missions' }).boundingBox();
    expect([1395, 1396]).toContain(Math.round(tableBox!.x + tableBox!.width));
    expect([1395, 1396]).toContain(Math.round(uploadBox!.x + uploadBox!.width));
    expect(await table.evaluate(element => element.scrollTop)).toBe(0);
    expect((await toolbar.boundingBox())!.y).toBe(88);
    expect(await toolbar.evaluate(element => getComputedStyle(element, '::before').backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    const toolbarBox = (await toolbar.boundingBox())!;
    const headerBox = (await header.boundingBox())!;
    expect(headerBox.y).toBe(140);
    expect(toolbarBox.y + toolbarBox.height + 12).toBe(headerBox.y);
    await expect(toolbar).toBeInViewport();
    await expect(header).toBeInViewport();
    expect(await toolbar.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    expect(await toolbar.evaluate(element => getComputedStyle(element).boxShadow)).toBe('none');
    expect(await header.evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    expect(await page.locator('.rows3').evaluate(element => getComputedStyle(element).maskImage)).toContain('64px');
    expect((await page.getByRole('heading', { name: 'Operations' }).boundingBox())!.y).toBeLessThan(0);
    expect((await page.locator('.p1tabs').boundingBox())!.y).toBeLessThan(0);
    await page.getByRole('button', { name: 'Back to top' }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.getByRole('button', { name: 'Back to top' })).toHaveCount(0);
    await context.close();
});

test('mission page fits the viewport when the window scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/__boards/operations/Ops-47-Missions-scrolled');
    await page.locator('.mission-files-page .mtb .b1').waitFor();
    const geometry = await page.evaluate(() => {
        const table = document.querySelector('.mission-files-page .pn.tbl')!;
        const upload = document.querySelector('.mission-files-page .mtb .b1')!;
        return { client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, table: table.getBoundingClientRect().right, upload: upload.getBoundingClientRect().right };
    });
    expect(geometry.scroll).toBe(geometry.client);
    expect(geometry.table).toBe(geometry.client - 44);
    expect(geometry.upload).toBe(geometry.client - 44);
});

test('active mission tables stick without an inner scrollbar at desktop and tablet widths', async ({ browser }) => {
    for (const [id, width] of [['Ops-12-Missions', 1440], ['W-Ops-12-Missions-fix', 1024]] as const) {
        const { page, context } = await renderPage(browser, `/operations/${id}`, width, 400, false);
        const table = page.getByLabel('Active mission files');
        expect(await table.evaluate(element => getComputedStyle(element).overflowY)).toBe('visible');
        await page.evaluate(() => window.scrollTo(0, 300));
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300);
        expect((await page.locator('.mission-files-page .mtb').boundingBox())!.y).toBe(88);
        expect((await table.locator('.tr.th').boundingBox())!.y).toBe(140);
        await context.close();
    }
});

test('typing and applying Bold in an Operations editor yields a bold Delta op', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/operations/Ops-04-New-campaign', 1440, 820, false);
    const editor = page.getByRole('textbox', { name: 'Brief' });
    await editor.click();
    await page.keyboard.type('Saltmarsh');
    await page.keyboard.press('Control+Shift+ArrowLeft');
    await page.getByRole('button', { name: 'bold' }).click();
    const ops = await page.locator('[data-rich-text][data-label="Brief"]').evaluate(node => (node as HTMLElement & { quill?: { getContents: () => { ops: unknown[] } } }).quill?.getContents().ops);
    expect(ops).toContainEqual({ insert: 'Saltmarsh', attributes: { bold: true } });
    await context.close();
});

test('new campaign keeps Create disabled until the required fields are filled', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/operations/Ops-04-New-campaign', 1440, 820, false);
    const create = page.getByRole('button', { name: 'Create' });
    await expect(create).toHaveAttribute('aria-disabled', 'true');
    await page.getByLabel('Name').fill('Saltmarsh');
    await page.getByLabel('Start date').fill('Sat 2 Jan 2027');
    await expect(create).toHaveAttribute('aria-disabled', 'false');
    await expect(page.getByLabel('Name')).toHaveClass('val');
    await context.close();
});
