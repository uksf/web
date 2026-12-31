import { expect, test, type Locator, type Page } from '@playwright/test';
import { adminHandlers } from './admin/admin-handlers';
import { adminApi, route } from './admin/admin-mocks';
import { auditRows, basicRows, discordRows, errorRows, paged } from './admin/log-fixtures';
import { variableItems } from './admin/page-fixtures';
import { infoState, mockInfo } from './info/info-mock';
import { now as modpackNow } from './modpack/fixtures';
import { mockModpack } from './modpack/mock-modpack';

const height = (target: Locator) => target.evaluate(element => element.getBoundingClientRect().height);
const right = (target: Locator) => target.evaluate(element => element.getBoundingClientRect().right);

test.beforeEach(async ({ page }) => page.setViewportSize({ width: 1440, height: 900 }));

async function openLongDoc(page: Page) {
    const state = infoState();
    const lines = Array.from({ length: 120 }, (_, index) => ({ insert: `Paragraph ${index + 1} of the long document.\n` }));
    state.docs.content['d-sop'].text = JSON.stringify({ ops: lines });
    await mockInfo(page, 'member', state);
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await expect(page.getByTestId('document')).toContainText('Paragraph 120');
}

test('a long document scrolls to its end, with the page panel under all of the text', async ({ page }) => {
    await openLongDoc(page);
    const last = page.getByText('Paragraph 120 of the long document.');
    await expect(last).not.toBeInViewport();
    await page.getByText('Paragraph 5 of the long document.').hover();
    await page.mouse.wheel(0, 20_000);
    await expect(last).toBeInViewport();
    const [text, panel] = await Promise.all([last, page.locator('.info-docs .rd > .rc')].map(item => item.evaluate(element => element.getBoundingClientRect().bottom)));
    expect(panel! - text!).toBeGreaterThan(16);
    expect(900 - panel!).toBeGreaterThanOrEqual(16);
});

test('the editor of a long document scrolls to its end', async ({ page }) => {
    await openLongDoc(page);
    await page.getByRole('button', { name: 'Edit' }).click();
    const last = page.locator('.ql-editor[contenteditable="true"]').getByText('Paragraph 120 of the long document.');
    await expect(last).not.toBeInViewport();
    await page.locator('.ql-editor').hover({ position: { x: 60, y: 60 } });
    await page.mouse.wheel(0, 20_000);
    await expect(last).toBeInViewport();
});

test('the row buttons in the document list have no square of their own', async ({ page }) => {
    await mockInfo(page, 'admin');
    await page.goto('/information/docs');
    const row = page.locator('.info .td:has(.ta), .info .tf:has(.ta)').first();
    await row.hover({ position: { x: 20, y: 10 } });
    await expect(row.locator('.ta')).toHaveCSS('opacity', '1');
    for (const button of await row.locator('.ta, .ta button').all()) {
        await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(button).toHaveCSS('background-image', 'none');
    }
});

test('About links back to Information and leaves space under its last section', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/about');
    const last = page.locator('.abt section').last();
    await last.scrollIntoViewIfNeeded();
    await page.locator('#main').evaluate(main => { main.scrollTop = main.scrollHeight; });
    expect(900 - await last.evaluate(element => element.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(16);
    await page.locator('#main').getByRole('link', { name: 'Information' }).click();
    await expect(page).toHaveURL(/\/information$/);
});

test('the Apply to join button on About has dark text on gold', async ({ page }) => {
    await mockInfo(page, 'guest');
    await page.goto('/information/about');
    const apply = page.getByRole('link', { name: 'Apply to join' });
    await expect(apply).toHaveCSS('background-color', 'rgb(254, 196, 0)');
    await expect(apply).toHaveCSS('color', 'rgb(22, 18, 10)');
});

test('a guide image opens on the page, and Escape returns to the guide', async ({ page }) => {
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    const shot = page.getByRole('button', { name: 'Arma3Sync run as administrator, open full size' });
    await shot.click();
    const viewer = page.getByRole('dialog', { name: 'Arma3Sync run as administrator' });
    await expect(viewer.getByRole('img')).toBeInViewport();
    expect(await viewer.evaluate(element => [element.clientWidth, element.clientHeight])).toEqual([1440, 900]);
    expect(page.context().pages()).toHaveLength(1);
    await page.keyboard.press('Escape');
    await expect(viewer).toHaveCount(0);
    await expect(shot).toBeFocused();
});

test('editing a variable keeps its row height and stays inside the panel', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems)]);
    await page.goto('/admin/variables');
    const row = page.locator('.lt .vr').first();
    await expect(row).toBeVisible();
    await expect(page.locator('.sk')).toHaveCount(0);
    const before = await height(row);
    await row.getByRole('button', { name: /Edit/ }).click();
    const input = row.getByRole('textbox');
    await input.fill('x'.repeat(600));
    await input.focus();
    expect(await height(row)).toBe(before);
    expect(await right(input)).toBeLessThanOrEqual(await right(row));
    expect(await right(row)).toBeLessThanOrEqual(1440);
});

test('a desktop log row opens its whole message with its line breaks', async ({ page }) => {
    const message = 'First line of the log\n    at Some.Method()\nLast line';
    await adminApi(page, recorder => [route(recorder, 'get', '/logging/basic', paged([{ id: 'long', timestamp: '2026-10-26T21:08:17Z', level: 0, message }], 1))]);
    await page.goto('/admin/logs');
    const row = page.locator('.lr:not(.lh)');
    const before = await height(row);
    await row.click();
    await expect(row).toHaveAttribute('aria-expanded', 'true');
    expect(await height(row)).toBeGreaterThan(before + 30);
    expect(await row.locator('.wr').evaluate(element => (element as HTMLElement).innerText)).toBe(message);
    await expect(page.locator('.lgx:has(> .op)').getByRole('button', { name: 'Copy entry' })).toBeVisible();
});

test('build log lines sit together without rules, and long line numbers fit', async ({ page }) => {
    await page.clock.setFixedTime(modpackNow);
    await mockModpack(page, 'member');
    await page.goto('/modpack/builds-dev?build=build-964&log=true');
    const lines = page.locator('.lgb [data-line]');
    await expect(lines.first()).toBeVisible();
    const looks = await lines.evaluateAll(items => items.map(item => ({ height: item.getBoundingClientRect().height, border: getComputedStyle(item).borderTopWidth, clipped: [...item.querySelectorAll('.ln')].some(number => number.scrollWidth > number.clientWidth) })));
    expect(new Set(looks.map(look => JSON.stringify(look)))).toEqual(new Set([JSON.stringify({ height: 20, border: '0px', clipped: false })]));
});

test('an icon button shows its name on hover, and a text button does not', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/docs');
    await page.getByRole('link', { name: 'Back to Information' }).hover();
    await expect(page.getByRole('tooltip')).toHaveText('Back to Information');
    await page.getByRole('navigation', { name: 'Docs' }).getByRole('button', { name: 'Medical', exact: true }).hover();
    await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('Admin Servers shows a skeleton in its panel while it loads', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/servers/infrastructure/installed', () => new Promise(() => undefined)), ...adminHandlers(recorder)]);
    await page.goto('/admin/servers');
    await expect(page.locator('.pn.st .sk-lines')).toBeVisible();
    await expect(page.locator('canvas[data-loader]')).toHaveCount(0);
});

for (const [layout, width] of [['desktop', 1440], ['tablet', 800]] as const) {
    test(`opening a log row from the keyboard keeps focus on it on ${layout}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await adminApi(page, recorder => [
            route(recorder, 'get', '/logging/audit', paged(auditRows)), route(recorder, 'get', '/logging/error', paged(errorRows)),
            route(recorder, 'get', '/logging/basic', paged(basicRows)), route(recorder, 'get', '/logging/discord', paged(discordRows))
        ]);
        for (const path of ['audit', 'errors', 'logs', 'discord']) {
            await page.goto(`/admin/${path}`);
            const row = page.locator('button.lr').nth(1);
            await row.focus();
            await page.keyboard.press('Enter');
            await expect(row, path).toHaveAttribute('aria-expanded', 'true');
            await expect(row, path).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(page.locator('.lgx:has(> .op)').getByRole('button', { name: 'Copy entry' }), path).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await page.keyboard.press('Enter');
            await expect(row, path).toHaveAttribute('aria-expanded', 'false');
            await expect(row, path).toBeFocused();
        }
    });
}

test('a tooltip goes when the pointer leaves the page', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/docs');
    await page.getByRole('link', { name: 'Back to Information' }).hover();
    const tooltip = page.locator('.app-tooltip');
    await expect(tooltip).toHaveText('Back to Information');
    await page.locator('html').dispatchEvent('pointerleave');
    await expect(tooltip).toHaveCount(0);
});

test('a tooltip shows over the full size image viewer', async ({ page }) => {
    await page.clock.setFixedTime(modpackNow);
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    await page.getByRole('button', { name: /open full size/ }).first().click();
    const close = page.getByRole('dialog').getByRole('button', { name: 'Close' });
    await close.hover();
    const tooltip = page.locator('.app-tooltip');
    await expect(tooltip).toHaveText('Close');
    expect(await tooltip.evaluate(element => element.matches(':popover-open'))).toBe(true);
    const at = await tooltip.boundingBox();
    const shown = await page.screenshot({ clip: at! });
    await tooltip.evaluate(element => { element.style.visibility = 'hidden'; });
    expect(shown.equals(await page.screenshot({ clip: at! }))).toBe(false);
});

async function withoutPopovers(page: Page) {
    await page.addInitScript(() => {
        const matches = Element.prototype.matches;
        Element.prototype.matches = function (selector: string) {
            if (selector.includes(':popover-open')) throw new DOMException('unknown pseudo-class', 'SyntaxError');
            return matches.call(this, selector);
        };
        delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
        delete (HTMLElement.prototype as Partial<HTMLElement>).hidePopover;
    });
}

test('a tooltip shows above the image viewer in a browser without popovers', async ({ page }) => {
    await withoutPopovers(page);
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    await page.getByTestId('guide-step').getByRole('button', { name: /full size/ }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).hover();
    const tooltip = page.getByRole('dialog').locator('.app-tooltip');
    await expect(tooltip).toHaveText('Close');
    await expect(tooltip).toBeVisible();
});

test('a tooltip still shows and closes in a browser without popovers', async ({ page }) => {
    await withoutPopovers(page);
    await mockInfo(page, 'member');
    await page.goto('/information/docs');
    const back = page.getByRole('link', { name: 'Back to Information' });
    const tooltip = page.locator('.app-tooltip');
    await back.hover();
    await expect(tooltip).toHaveText('Back to Information');
    await expect(tooltip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tooltip).toHaveCount(0);
    await expect(back).toBeVisible();
});
