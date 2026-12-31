import { expect, test, type Page } from '@playwright/test';
import { mockCommand } from './command-org/command-mock';
import { apiUrl, mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';

async function hold(page: Page, path: RegExp) {
    let release = () => undefined as void;
    const released = new Promise<void>(resolve => { release = resolve; });
    await page.route(url => url.href.startsWith(apiUrl) && path.test(url.pathname), async route => {
        await released;
        await route.fallback();
    });
    return () => release();
}

for (const [name, held] of [['tree', /^\/units\/tree$/], ['unit list', /^\/units$/]] as const) {
    test(`a phone link to a new unit opens no editor while the ${name} loads`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 800 });
        await mockCommand(page);
        const release = await hold(page, held);
        await page.goto('/command/units?unit=new');
        await expect(page.locator('.sk').first()).toBeAttached();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        release();
        await expect(page.getByRole('dialog', { name: 'New unit' })).toBeVisible();
    });
}

test('a phone link to a unit opens no editor and asks for nothing about the unit while the tree loads', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await mockCommand(page);
    const asked: string[] = [];
    page.on('request', request => { if (request.method() === 'GET') asked.push(new URL(request.url()).pathname); });
    const release = await hold(page, /^\/units\/tree$/);
    await page.goto('/command/units?unit=u-air');
    await expect(page.locator('.sk').first()).toBeAttached();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(asked).not.toContain('/units/u-air');
    release();
    await expect(page.getByRole('dialog', { name: 'Unit' })).toBeVisible();
});

test('only one loading message is announced while several parts of a page load', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    const releaseFolders = await hold(page, /^\/docs\/folders/);
    const releaseBoards = await hold(page, /^\/boards/);
    await page.goto('/information');
    const main = page.locator('#main');
    await expect(main.locator('.sk')).toHaveCount(2);
    await expect(main.getByRole('status')).toHaveCount(1);
    releaseFolders();
    await expect(main.locator('.sk')).toHaveCount(1);
    await expect(main.getByRole('status')).toHaveCount(1);
    releaseBoards();
    await expect(main.locator('.sk')).toHaveCount(0);
    await expect(main.getByRole('status')).toHaveCount(0);
});

test('the recruiter filter says it is loading until the recruiters arrive', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    const release = await hold(page, /^\/recruitment\/recruiters$/);
    await page.goto('/recruitment?recruiter=someone');
    await expect(page.getByRole('button', { name: 'Loading SR1s' })).toBeDisabled();
    await expect(page.getByRole('combobox', { name: 'SR1' })).toHaveCount(0);
    release();
    await expect(page.getByRole('combobox', { name: 'SR1' })).toBeVisible();
});

test('a page with loaded data keeps it on screen during a refresh', async ({ page }) => {
    const { hubs } = await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    await page.goto('/recruitment');
    const list = page.locator('.rcm');
    await expect(page.locator('.sk')).toHaveCount(0);
    const before = await list.innerText();
    const asked = page.waitForRequest(request => new URL(request.url()).pathname === '/recruitment/applications/active');
    const release = await hold(page, /^\/recruitment\/applications\/active$/);
    await hubs.send('all', 'ReceiveAccountUpdate');
    await asked;
    await expect(page.locator('.sk')).toHaveCount(0);
    expect(await list.innerText()).toBe(before);
    release();
});

test('a loading application shows no recruiters remembered from the list', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    await page.goto('/recruitment');
    await expect(page.getByRole('combobox', { name: 'SR1' })).toBeVisible();
    const release = await hold(page, /^\/recruitment\/applications\/tom$/);
    await page.locator('#main a[href="/recruitment/tom"]').first().click();
    await expect(page.locator('.sk .rvh')).toBeAttached();
    await expect(page.locator('.sk .rvd')).toHaveCount(0);
    release();
    await expect(page.locator('.rvh .rvd')).toBeVisible();
});
