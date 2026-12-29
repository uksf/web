import { expect, test, type Locator } from '@playwright/test';
import { openRequests } from './cmd-requests/handlers';
import { initialState, mockCommand } from './command-org/command-mock';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { personnelMocks } from './personnel/personnel-mocks';
import { sweepHandlers } from './sweep-fixtures';

const box = async (target: Locator) => (await target.boundingBox())!;

test.beforeEach(async ({ page }) => page.setViewportSize({ width: 1440, height: 900 }));

test('every request type waits for a recipient before its next choice', async ({ page }) => {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    const next = { 'Promote or demote': 'New rank', Transfer: 'New unit', 'Assign role': 'New role', 'Chain of command position': 'Unit', 'Unit removal': 'Unit', 'Medic attachment': 'Troop', 'Update training': 'Training' };
    for (const [type, field] of Object.entries(next)) {
        await dialog.getByRole('tab', { name: type }).click();
        const choice = dialog.getByRole('combobox', { name: field, exact: true });
        await expect(choice, type).toBeDisabled();
        await dialog.getByRole('combobox').first().click();
        await dialog.getByRole('option').first().click();
        await expect(choice, type).toBeEnabled();
    }
});

test('a request field closes when its label, the gap beside its label or its arrow is clicked', async ({ page }) => {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await dialog.getByRole('tab', { name: 'Unit removal' }).click();
    const field = dialog.getByRole('combobox', { name: 'Recipient' });
    await field.click();
    await dialog.getByRole('option').first().click();
    const label = await box(dialog.getByText('Recipient', { exact: true }));
    const frame = await box(field.locator('xpath=..'));
    const middle = label.y + label.height / 2;
    const spots = { label: [label.x + 4, middle], gap: [frame.x + frame.width - 20, middle], arrow: [frame.x + frame.width - 16, frame.y + frame.height / 2] } as const;
    for (const [name, [x, y]] of Object.entries(spots)) {
        await field.click();
        await expect(field, name).toHaveAttribute('aria-expanded', 'true');
        await page.mouse.click(x, y);
        await expect(field, name).toHaveAttribute('aria-expanded', 'false');
    }
});

test('the category button on a training names itself like its neighbours and shows whole category names', async ({ page }) => {
    await mockCommand(page, { state: initialState() });
    await page.goto('/command/training');
    const category = page.getByRole('combobox', { name: /^Category of / }).first();
    await category.hover();
    await expect(page.getByRole('tooltip')).toHaveText('Category');
    await category.click();
    const options = page.getByRole('option');
    await expect(options.first()).toHaveText('No category');
    const shapes = await options.evaluateAll(items => items.map(item => {
        const range = document.createRange();
        range.selectNodeContents(item);
        const text = range.getBoundingClientRect();
        return { lines: range.getClientRects().length, inside: text.right <= item.getBoundingClientRect().right };
    }));
    expect(shapes).toEqual(shapes.map(() => ({ lines: 1, inside: true })));
    const list = await box(page.getByRole('listbox'));
    expect(list.x + list.width).toBeLessThanOrEqual(1440);
});

test('a log entry offers its copy button on hover, before it is opened', async ({ page }) => {
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    for (const path of ['/admin/audit', '/admin/errors', '/admin/logs', '/admin/discord']) {
        await page.mouse.move(0, 0);
        await page.goto(path);
        const row = page.locator('.lgx').nth(1);
        const copy = row.getByRole('button', { name: 'Copy entry' });
        await expect(copy, path).toHaveCSS('opacity', '0');
        await row.hover();
        await expect(copy, path).toHaveCSS('opacity', '1');
        await expect(row.locator('button').first(), path).toHaveAttribute('aria-expanded', 'false');
        const [line, button] = [await box(row), await box(copy)];
        expect(Math.abs(line.y + (line.height - 1) / 2 - button.y - button.height / 2), path).toBeLessThanOrEqual(1);
    }
});

test('the text and the Delete button of an open LOA sit in the middle of its details', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-26T12:00:00Z'));
    await mockApi(page, { role: 'admin', extra: personnelMocks().handlers });
    await page.goto('/personnel/loas');
    await page.getByTestId('loa-gantt').getByRole('button', { name: /Cpl\.Whitlock\.S/ }).click();
    await page.getByRole('region', { name: 'Past LOAs' }).locator('button.lrow').first().click();
    const offCentre = (outer: Locator, inner: string) => outer.evaluate((element, selector) => {
        const [out, ...parts] = [element, ...element.querySelectorAll(selector)].map(item => item.getBoundingClientRect());
        const border = parseFloat(getComputedStyle(element).borderTopWidth);
        return parts.map(part => Math.abs((part.top - out!.top - border) - (out!.bottom - part.bottom)));
    }, inner);
    const card = page.getByTestId('loa-card');
    const detail = page.getByTestId('loa-detail');
    await expect(card.getByRole('button', { name: 'Delete' })).toBeVisible();
    await expect(detail).toBeVisible();
    for (const gap of [...await offCentre(card, 'dl, button'), ...await offCentre(detail, 'div')]) expect(gap).toBeLessThanOrEqual(1);
});

test('a hovered row is lit across its full box, borders included, and nothing else on the page is', async ({ page }) => {
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    for (const [path, selector] of [['/operations/campaigns', 'a.cl'], ['/operations/missions', '.lrow'], ['/command/requests/history', '.lrow'], ['/command/ranks', '.kr:not(.kh)']] as const) {
        await page.goto(path);
        const row = page.locator(selector).nth(1);
        await row.hover();
        const light = await row.evaluate(element => {
            const { height, backgroundColor, borderRadius } = getComputedStyle(element, '::after');
            return { overhang: parseFloat(height) - element.clientHeight, lit: backgroundColor, corner: borderRadius };
        });
        expect(light.lit, path).toBe('rgba(255, 240, 210, 0.07)');
        expect(light.corner, path).toBe('6px');
        expect(light.overhang, path).toBeGreaterThanOrEqual(1);
        expect(light.overhang, path).toBeLessThanOrEqual(2);
    }
});

test('the text and the arrow of a past request share one middle line', async ({ page }) => {
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    await page.goto('/command/requests/history');
    const middles = await page.locator('.hsx').first().evaluate(row => [row, ...row.children].map(item => { const { top, height } = item.getBoundingClientRect(); return top + height / 2; }));
    for (const middle of middles) expect(Math.abs(middle - middles[0]!)).toBeLessThanOrEqual(1.5);
});
