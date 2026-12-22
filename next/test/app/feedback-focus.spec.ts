import { expect, test, type Locator, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { allow, pin, startCapture, submit, type Sent } from './feedback-harness';
import { apiUrl, mockApi } from './mock-api';
import { serversHandlers, offlineServers } from './ops-servers/servers-fixtures';

const desktop = { width: 1440, height: 900 };

async function pinOption(page: Page, sent: unknown[], option: Locator) {
    await startCapture(page);
    await expect(option).toBeVisible();
    const box = await option.boundingBox();
    if (!box) throw new Error(`${option} has no box`);
    await pin(page, box.x + 6, box.y + box.height / 2);
    await expect(option).toBeVisible();
    await submit(page);
    return (sent[0] as Sent).pins[0].locator;
}

test('an open mission picker keeps its typed filter', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent = await allow(page, [], { role: 'admin', extra: serversHandlers({ servers: offlineServers() }, []) });
    await page.goto('/operations/servers?server=server-quaternary');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.getByRole('combobox', { name: 'Mission' }).click();
    const input = page.locator('input[aria-label="Mission"]');
    await input.fill('a');
    const option = page.locator('#ops-mission-list-0');
    const name = await option.locator('b').textContent();
    expect((await pinOption(page, sent, option))?.text).toContain(name);
    await expect(page.locator('.feedback-layer')).toHaveCount(0);
    await expect(input).toHaveValue('a');
    await expect(input).toBeFocused();
    await page.getByRole('textbox', { name: 'Search servers' }).or(page.locator('.crumb, h1, header')).first().click();
    await expect(input).toHaveCount(0);
});

test('an open server log filter stays open', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent = await allow(page, [], { role: 'admin', extra: serversHandlers({}, []) });
    await page.goto('/operations/servers?log=server-main');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.getByRole('button', { name: 'Level' }).click();
    const option = page.locator('[role="menuitemcheckbox"]', { hasText: 'warning' });
    expect(await pinOption(page, sent, option)).toMatchObject({ text: expect.stringContaining('warning') });
});

test('an open searchable combobox keeps its typed search', async ({ page }) => {
    await page.setViewportSize(desktop);
    const members = [{ id: 'm1', displayName: 'Cpl.Whitlock.S' }, { id: 'm2', displayName: 'Pte.Ellingham.O' }];
    const sent = await allow(page, [], { role: 'admin', extra: [http.get(`${apiUrl}/accounts/members`, () => HttpResponse.json(members)), http.get(`${apiUrl}/ranks/:id?`, () => HttpResponse.json([]))] });
    await page.goto('/command/requests');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.getByRole('button', { name: /New request/ }).first().click();
    await page.getByText(/^Promotion|^Rank/).first().click();
    const search = page.getByRole('combobox').first();
    await search.click();
    await search.pressSequentially('whit');
    const option = page.locator('[role="option"]', { hasText: 'Whitlock' });
    await expect(option).toBeVisible();
    const input = page.locator('.ui-combo.open input');
    expect(await pinOption(page, sent, option)).toMatchObject({ role: 'option', text: 'Cpl.Whitlock.S' });
    await expect(input).toHaveValue('whit');
});

for (const direction of ['Back', 'Forward'] as const) {
    test(`${direction} ends an open capture and says so`, async ({ page }) => {
        const sent = await allow(page);
        await page.goto('/home');
        await expect(page.getByTestId('feedback-trigger')).toBeVisible();
        await page.getByTestId('side-nav').getByRole('link', { name: 'Units' }).click();
        await expect(page).toHaveURL(/\/units\/orbat$/);
        if (direction === 'Forward') {
            await page.goBack();
            await expect(page).toHaveURL(/\/home$/);
        }
        await startCapture(page);
        await pin(page, 40, 160);
        await (direction === 'Back' ? page.goBack() : page.goForward());
        await expect(page.getByRole('dialog', { name: 'Feedback capture' })).toHaveCount(0);
        await expect(page.getByRole('dialog', { name: 'The page changed, so the feedback capture was closed' })).toBeVisible();
        await expect(page.getByTestId('shell')).not.toHaveAttribute('inert');
        expect(sent).toEqual([]);
    });
}

test('a pinned element that leaves the page keeps the details from pin time', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent: unknown[] = [];
    const { feedbackHandlers } = await import('./feedback-harness');
    const { hubs } = await mockApi(page, { role: 'member', extra: feedbackHandlers(sent) });
    await page.goto('/home');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.getByRole('button', { name: /^Notifications/ }).click();
    const text = page.locator('.nm', { hasText: 'Pte.Kowalski.J' });
    const box = await text.boundingBox();
    if (!box) throw new Error('the notification has no box');
    await startCapture(page);
    await pin(page, box.x + 10, box.y + 6);
    await expect(async () => {
        hubs.send('notifications', 'ReceiveClear', ['n1']);
        await expect(text).toHaveCount(0, { timeout: 500 });
    }).toPass();
    await submit(page);
    expect((sent[0] as Sent).pins[0].locator?.text).toContain('Pte.Kowalski.J');
});

async function inputWidths(page: Page, role: 'refused' | 'absent') {
    await page.setViewportSize(desktop);
    await mockApi(page, {
        role: 'admin', extra: [
            http.get(`${apiUrl}/feedback-captures/allowed`, () => HttpResponse.json({ allowed: false })),
            http.get(`${apiUrl}/variables`, () => HttpResponse.json([{ key: 'BUILD_TOKEN', item: 'short' }])),
            ...serversHandlers({ servers: offlineServers() }, [])
        ]
    });
    if (role === 'absent') await page.route('**/src/app/shell/feedback-gate.tsx*', route => route.fulfill({ contentType: 'text/javascript', body: 'export function FeedbackTrigger() { return null; }' }));
    const widths: Record<string, string> = {};
    const measure = async (name: string, input: Locator) => {
        for (const value of ['ab', 'a much longer value '.repeat(6)]) {
            await input.fill(value);
            widths[`${name} ${value.length}`] = await input.evaluate(node => getComputedStyle(node).width);
        }
    };
    await page.goto('/admin/variables');
    await measure('item', page.getByRole('textbox', { name: 'Item' }));
    await page.getByRole('button', { name: 'Edit BUILD_TOKEN' }).click();
    await measure('edit', page.getByRole('textbox', { name: 'Value of BUILD_TOKEN' }));
    await measure('find', page.getByRole('textbox', { name: 'Find a key or value' }));
    await page.goto('/operations/servers?server=server-quaternary&edit=1');
    await page.getByRole('button', { name: 'Show Server password' }).click();
    await measure('password', page.getByLabel('Server password', { exact: true }));
    return widths;
}

test('a refused account sees secret inputs at the size they have without the feature', async ({ page, context }) => {
    const refused = await inputWidths(page, 'refused');
    const absent = await inputWidths(await context.newPage(), 'absent');
    expect(Object.keys(refused)).toHaveLength(8);
    expect(refused).toEqual(absent);
});
