import { expect, test } from '@playwright/test';
import { horizontalOverflow } from '../control-audit';
import { mockInfo } from './info-mock';

const pages = ['/information', '/information/about', '/information/boards', '/information/boards/unit-tasks', '/information/boards/unit-tasks?card=c4', '/information/docs', '/information/docs?folder=f-medical&document=d-sop'];

const landmark = {
    '/information': (page: import('@playwright/test').Page) => page.getByRole('heading', { name: 'Information' }),
    '/information/about': (page: import('@playwright/test').Page) => page.getByRole('heading', { name: 'British special forces, in Arma 3, since 2011' }),
    '/information/boards': (page: import('@playwright/test').Page) => page.getByRole('heading', { name: 'Boards' }),
    '/information/boards/unit-tasks': (page: import('@playwright/test').Page) => page.getByRole('heading', { name: 'Unit Tasks' }),
    '/information/boards/unit-tasks?card=c4': (page: import('@playwright/test').Page) => page.getByRole('dialog', { name: 'Card details' }),
    '/information/docs': (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Docs' }),
    '/information/docs?folder=f-medical&document=d-sop': (page: import('@playwright/test').Page) => page.getByRole('heading', { name: 'Casualty care SOP' })
};

for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    test(`information pages have no horizontal overflow at ${width}px`, async ({ page }) => {
        test.setTimeout(60_000);
        await page.setViewportSize({ width, height: 900 });
        await mockInfo(page, 'admin');
        const found: string[] = [];
        for (const path of pages) {
            await page.goto(path);
            await expect(landmark[path as keyof typeof landmark](page)).toBeVisible();
            const overflow = await horizontalOverflow(page);
            if (overflow > 0) found.push(`${path} ${overflow}px`);
        }
        expect(found).toEqual([]);
    });
}

test('phone board switches columns with tabs and opens the card sheet', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks');
    await expect(page.getByRole('tabpanel', { name: 'Todo' }).locator('.kc')).toHaveCount(2);
    await page.getByRole('tab', { name: /Done/ }).click();
    await expect(page.getByRole('tab', { name: /Done/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'Done' }).locator('.kc')).toHaveCount(4);
    await page.locator('[data-card="c7"]').click();
    await expect(page.getByRole('dialog', { name: 'Card details' }).getByLabel('Card title')).toHaveValue('Use of assets SOP');
    await expect(page).toHaveURL(/card=c7/);
});

test('phone docs shows the tree, then the document with a picker back to the tree', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockInfo(page, 'member');
    await page.goto('/information/docs');
    const tree = page.getByRole('navigation', { name: 'Docs' });
    await tree.getByRole('button', { name: 'Medical', exact: true }).click();
    await tree.getByRole('link', { name: 'Casualty care SOP' }).click();
    await expect(page.getByTestId('document')).toContainText('Return fire');
    await expect(tree).toHaveCount(0);
    await page.getByRole('button', { name: /Medical \/ Casualty care SOP/ }).click();
    await expect(tree.getByRole('link', { name: 'Casualty care SOP' })).toHaveAttribute('aria-current', 'page');
});

async function swipe(page: import('@playwright/test').Page, x: number, y: number, dx: number) {
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    for (let step = 1; step <= 8; step++) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * step / 8, y, id: 1 }] });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await client.detach();
}

test.describe('phone column tabs', () => {
test.use({ hasTouch: true, viewport: { width: 320, height: 700 } });

test('phone column tabs scroll by touch to the last column', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks');
    const strip = page.getByRole('tablist', { name: 'Columns' });
    const done = page.getByRole('tab', { name: /Done/ });
    const before = await done.boundingBox();
    const stripBox = await strip.boundingBox();
    if (!before || !stripBox) throw new Error('column tabs missing');
    expect(before.x + before.width).toBeGreaterThan(320);
    await swipe(page, stripBox.x + stripBox.width - 24, stripBox.y + stripBox.height / 2, -180);
    await expect.poll(async () => strip.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
    await done.click();
    await expect(done).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'Done' })).toBeVisible();
});
});

async function indicator(locator: import('@playwright/test').Locator) {
    return locator.evaluate(element => {
        const style = getComputedStyle(element);
        const parent = element.parentElement ? getComputedStyle(element.parentElement).boxShadow : 'none';
        return { outline: style.outlineStyle, shadow: style.boxShadow, parent };
    });
}

test('editable info fields show a focus indicator on desktop and phone', async ({ page }) => {
    await mockInfo(page, 'admin');
    await page.goto('/information/boards/unit-tasks');
    const title = page.getByLabel('New card title');
    await title.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(title).toBeFocused();
    const titled = await indicator(title);
    expect(titled.outline === 'none' && titled.shadow === 'none').toBe(false);

    await page.getByRole('button', { name: 'Board settings' }).click();
    const name = page.getByLabel('Board name');
    await name.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const named = await indicator(name);
    expect(named.outline === 'none' && named.parent === 'none').toBe(false);
    await page.keyboard.press('Escape');

    await page.goto('/information/boards/unit-tasks?card=c4');
    const dialog = page.getByRole('dialog', { name: 'Card details' });
    const cardTitle = dialog.getByLabel('Card title');
    await cardTitle.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const cardNamed = await indicator(cardTitle);
    expect(cardNamed.outline === 'none' && cardNamed.shadow === 'none').toBe(false);
    await dialog.locator('#card-description').click();
    const description = dialog.locator('textarea#card-description');
    await description.focus();
    const described = await indicator(description);
    expect(described.outline === 'none' && described.shadow === 'none').toBe(false);
    await dialog.getByRole('button', { name: 'Add label' }).click();
    const label = dialog.getByLabel('Add label');
    await label.focus();
    const labelled = await indicator(label);
    expect(labelled.outline === 'none' && labelled.shadow === 'none').toBe(false);
    const comment = dialog.getByLabel('Write a comment');
    await comment.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const commented = await indicator(comment);
    expect(commented.outline === 'none' && commented.shadow === 'none').toBe(false);

    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('navigation', { name: 'Docs' }).getByRole('button', { name: 'Options for Casualty care SOP' }).click();
    await page.getByRole('menuitem', { name: /Edit$/ }).click();
    const documentName = page.getByLabel('Document name');
    await documentName.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const documented = await indicator(documentName);
    expect(documented.outline === 'none' && documented.parent === 'none').toBe(false);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/information/boards/unit-tasks');
    const phoneTitle = page.getByLabel('New card title');
    await phoneTitle.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const phoned = await indicator(phoneTitle);
    expect(phoned.outline === 'none' && phoned.shadow === 'none').toBe(false);
});

for (const [name, options] of [['phone', { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }], ['touch laptop', { viewport: { width: 1024, height: 768 }, hasTouch: true }]] as const)
test(`a ${name} shows the document row buttons beside the folder and document names`, async ({ browser }) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await mockInfo(page, 'admin');
    await page.goto('/information/docs');
    const folder = page.locator('.tf:has(.ta):has(.tt[aria-expanded])').first();
    if (await folder.locator('.tt').getAttribute('aria-expanded') === 'false') await folder.locator('.tt').tap();
    for (const [row, label] of [[folder, '.tt'], [page.locator('.td:has(.ta)').first(), 'a']] as const) {
        await expect(row.locator('.ta')).toHaveCSS('opacity', '1');
        const text = await row.locator(label).evaluate(element => element.getBoundingClientRect().right - parseFloat(getComputedStyle(element).paddingRight));
        expect(text).toBeLessThanOrEqual((await row.locator('.ta').boundingBox())!.x);
    }
    await context.close();
});

for (const width of [375, 768, 1440]) test(`the Information lists reach their panel edges and inset their content at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockInfo(page, 'admin');
    await page.goto('/information');
    const rows = page.locator('.hub .lrow');
    await expect(rows.nth(1)).toBeVisible();
    expect(await rows.evaluateAll(items => items.flatMap(row => {
        const panel = row.closest('.pn')!.getBoundingClientRect(), box = row.getBoundingClientRect();
        const first = row.firstElementChild!.getBoundingClientRect(), last = row.lastElementChild!.getBoundingClientRect();
        const reaches = Math.abs(box.left - panel.left) <= 1 && Math.abs(box.right - panel.right) <= 1;
        return reaches && first.left - box.left >= 16 && box.right - last.right >= 16 ? [] : [row.textContent];
    }))).toEqual([]);
});
