import { expect, test, type Locator, type Page } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';

async function open(page: Page, path: string, width = 1440) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    await page.goto(path);
}

const clickAndSample = (button: Locator, again = 0) => button.evaluate((element: HTMLElement, wait) => new Promise<number[]>(resolve => {
    const target = element.closest('.lgx') ?? element.closest('.lrow')!.nextElementSibling!;
    const heights: number[] = [];
    const sample = () => {
        if (target.isConnected) heights.push(target.getBoundingClientRect().height);
        if (performance.now() - start < 700) requestAnimationFrame(sample);
        else resolve(heights);
    };
    let start = performance.now();
    element.click();
    if (!wait) { requestAnimationFrame(sample); return; }
    window.setTimeout(() => { heights.push(target.getBoundingClientRect().height); start = performance.now(); element.click(); requestAnimationFrame(sample); }, wait);
}), again);

const rises = (heights: number[]) => heights.filter((height, index) => index > 0 && height > heights[index - 1]! + 0.5);

test('a closing folder never grows back before it goes', async ({ page }) => {
    await open(page, '/information/docs?folder=f-medical&document=d-sop');
    const folder = page.locator('.info-docs aside.tr .lrow', { hasText: 'Medical' }).first();
    await expect(page.getByText('Medic kit list')).toBeVisible();
    const toggle = folder.locator('button[aria-expanded="true"]').first();
    const heights = await clickAndSample(toggle);
    expect(heights.length).toBeGreaterThan(4);
    expect(rises(heights)).toEqual([]);
    await expect(page.getByText('Medic kit list')).toHaveCount(0);
});

test('a log row closed while it opens shrinks from where it was', async ({ page }) => {
    await open(page, '/admin/errors', 900);
    const row = page.locator('.lgx > button').first();
    const heights = await clickAndSample(row, 30);
    expect(heights.length).toBeGreaterThan(4);
    expect(rises(heights)).toEqual([]);
});

test('the last row of an open folder keeps its divider when more rows follow', async ({ page }) => {
    await open(page, '/information/docs?folder=f-medical&document=d-sop');
    await expect(page.locator('.info-docs aside.tr .lrow', { hasText: 'Medic kit list' })).toHaveCSS('border-bottom-color', 'rgba(255, 240, 210, 0.06)');
});

for (const log of ['audit', 'errors', 'logs', 'discord']) test(`a phone ${log} row keeps its date clear of the copy button, which copies the entry`, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, `/admin/${log}`, 375);
    const row = page.locator('.lgx').first();
    const message = await row.locator('p [data-feedback-secret]').innerText();
    await row.locator('button.qr').click();
    const copy = row.getByRole('button', { name: 'Copy entry' });
    const button = (await copy.boundingBox())!;
    const date = (await row.locator('.w > :last-child').boundingBox())!;
    expect(date.x + date.width).toBeLessThanOrEqual(button.x);
    await copy.click();
    await expect(row.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(message);
    await page.mouse.move(5, 5);
    await expect(copy).toBeVisible();
});

test('the reason field of a request shows keyboard focus', async ({ page }) => {
    await open(page, '/command/requests');
    await page.getByRole('button', { name: 'New request' }).first().click();
    const reason = page.getByRole('textbox', { name: 'Reason' });
    await expect(reason).not.toHaveCSS('box-shadow', 'rgb(254, 196, 0) 0px 0px 0px 1px inset');
    await reason.focus();
    await expect(reason).toHaveCSS('box-shadow', 'rgb(254, 196, 0) 0px 0px 0px 1px inset');
});

test('the inherit checkbox sits inside its permission panel', async ({ page }) => {
    await open(page, '/information/docs?folder=f-medical&document=d-sop');
    await page.locator('.info-docs aside.tr .lrow', { hasText: 'Medical' }).first().hover();
    await page.getByRole('button', { name: 'Create new document in Medical' }).click();
    await page.getByRole('button', { name: 'Viewers' }).click();
    await expect(page.locator('.pp .cbx', { hasText: 'Inherit from parent' })).toHaveCSS('padding-left', '16px');
});

const divider = 'rgba(255, 240, 210, 0.06)';
const none = 'rgba(0, 0, 0, 0)';
const bottomLines = (rows: Locator) => rows.evaluateAll(items => items.map(item => getComputedStyle(item).borderBottomColor));

test('phone log rows keep the line between them', async ({ page }) => {
    await open(page, '/admin/errors', 375);
    const rows = page.locator('.lgx > .qr');
    await expect(rows.nth(1)).toBeVisible();
    const widths = await rows.evaluateAll(items => items.map(item => getComputedStyle(item).borderTopWidth));
    expect(widths).toEqual(['0px', ...Array(widths.length - 1).fill('1px')]);
});

for (const [name, path, selector] of [
    ['LOA chart', '/personnel/loas', '[data-testid="loa-gantt"] .loa-item > .lrow'],
    ['discharges', '/personnel/discharges', '.p1dl .row-box > .lrow'],
    ['past LOAs', '/personnel/loas', '.p4list .row-box > .lrow']
] as const) test(`every closed ${name} row but the last has a divider`, async ({ page }) => {
    await open(page, path);
    const rows = page.locator(selector);
    await expect(rows.nth(1)).toBeVisible();
    const lines = await bottomLines(rows);
    expect(lines).toEqual([...Array(lines.length - 1).fill(divider), none]);
});

test('grouped member rows keep their dividers as units close, and only the final row has none', async ({ page }) => {
    await open(page, '/command/members');
    await page.getByRole('button', { name: 'Group by unit' }).click();
    const units = page.locator('.m7u');
    await expect(units.nth(1)).toBeVisible();
    const rows = page.locator(':is(.m7u, .m7u ~ .xp .lrow):not(:has(+ .on, + .xp > .on:first-child))');
    const check = async () => {
        await page.mouse.move(0, 0);
        const lines = await bottomLines(rows);
        expect(lines.length).toBeGreaterThan(1);
        expect(lines.slice(0, -1)).not.toContain(none);
        expect(lines.at(-1)).toBe(none);
    };
    await check();
    for (const unit of (await units.all()).slice(1).reverse()) {
        await unit.click();
        await expect(unit).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator('.xp[inert]')).toHaveCount(0);
        await check();
    }
});

test('an open discharge has the plain wash, not the gold of a chosen item', async ({ page }) => {
    await open(page, '/personnel/discharges');
    const row = page.locator('.p1dr').first();
    await row.click();
    await expect(row).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.move(0, 0);
    await expect.poll(() => row.evaluate(item => getComputedStyle(item, '::after').backgroundColor)).toBe('rgba(255, 240, 210, 0.05)');
});

test('Home opened with no connection does not stay on its loading panel', async ({ page }) => {
    await open(page, '/information/about');
    await expect(page.locator('.app-brand')).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.locator('.app-brand').click();
    await expect(page).toHaveURL(/\/(home)?$/);
    await expect(page.locator('.hero, [class*="hero"]').first()).toBeVisible();
    await expect(page.getByText('Loading operations')).toHaveCount(0);
});

test('the last admin error row keeps its divider above the pager', async ({ page }) => {
    await open(page, '/admin/errors');
    const rows = page.locator('.lgx > .lrow');
    await expect(rows.nth(1)).toBeVisible();
    expect(new Set(await bottomLines(rows))).toEqual(new Set([divider]));
});
