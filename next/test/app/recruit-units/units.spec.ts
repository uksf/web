import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { unitsApi } from './units-fixtures';

test.beforeEach(async ({ page }) => page.setViewportSize({ width: 1440, height: 1000 }));

test('/units redirects to the combat ORBAT, loaded from the chart API', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'member', extra: unitsApi() });
    await page.goto('/units');
    await expect(page).toHaveURL(/\/units\/orbat$/);
    const chart = page.getByRole('region', { name: 'Organisation chart' });
    await expect(chart.locator('.u8n')).toHaveCount(16);
    await expect(chart.locator('.u8p')).toHaveCount(5);
    await expect(chart.locator('.u8stk')).toHaveCount(4);
    await expect(chart.getByRole('link', { name: /^Air Troop/ })).toContainText('Kestrel');
    await expect(chart.getByRole('link', { name: /^SFM/ }).locator('.u6via')).toHaveText(['medical_servicesAir Troop', 'medical_servicesBoat Troop']);
    await expect(chart.getByRole('link', { name: /^Air Troop/ }).locator('.u6att[title="Attached combat medic"]')).toHaveCount(1);
    expect(calls).toContain('GET /units/chart/combat');
    await expect(page.getByRole('link', { name: 'ORBAT', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('secondary and auxiliary tabs load their charts without medic links', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'member', extra: unitsApi() });
    await page.goto('/units/orbat');
    await page.getByRole('link', { name: 'Secondary ORBAT' }).click();
    await expect(page).toHaveURL(/\/units\/secondary$/);
    await expect(page.locator('.u8n')).toHaveCount(4);
    await expect.poll(() => calls).toContain('GET /units/chart/secondary');
    await page.getByRole('link', { name: 'Auxiliary ORBAT' }).click();
    await expect(page.locator('.u8n')).toHaveCount(8);
    await expect(page.locator('.u8stk')).toHaveCount(2);
    await expect(page.locator('.u6att')).toHaveCount(0);
    await expect.poll(() => calls).toContain('GET /units/chart/auxiliary');
});

test('a unit opens from the chart with path, parent, chain of command and members', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'member', extra: unitsApi() });
    await page.goto('/units/orbat');
    await page.getByRole('link', { name: /^Air Troop/ }).click();
    await expect(page).toHaveURL(/\/units\/air-troop$/);
    await expect.poll(() => calls).toContain('GET /units/air-troop');
    const unit = page.getByTestId('unit');
    await expect(unit.getByRole('heading', { level: 1 })).toHaveText('Air Troop');
    await expect(unit.getByRole('navigation', { name: 'Unit path' })).toHaveText(/ORBAT.*UKSF.*Sabre Squadron.*Strike Element.*Air Troop/);
    await expect(unit.locator('.u6fx')).toContainText('CallsignKestrel');
    await expect(unit.locator('.u6fx')).toContainText('Members6');
    await expect(unit.locator('.u6cc')).toHaveText(['1iCLt.Varley.MTroop Leader', '2iCSgt.Thackeray.BTeam Leader', '3iCCpl.Whitlock.SSection 2iC']);
    await expect(unit.locator('.u6tr')).toHaveCount(3);
    await expect(unit.locator('.u6tr').last()).toContainText('Attached medic');
    await unit.getByRole('link', { name: 'Strike Element' }).first().click();
    await expect(page).toHaveURL(/\/units\/strike-element$/);
    await expect(unit.getByRole('heading', { level: 1 })).toHaveText('Strike Element');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/units\/air-troop$/);
});

test('an unknown unit shows not found and a failed chart shows the failure', async ({ page }) => {
    await mockApi(page, { role: 'member', extra: unitsApi({ fail: true }) });
    await page.goto('/units/nope');
    await expect(page.getByText('Unit not found')).toBeVisible();
    await page.goto('/units/orbat');
    await expect(page.getByRole('alert')).toContainText('The ORBAT failed to load');
});

test('a guest is sent to sign in from units', async ({ page }) => {
    await mockApi(page, { role: 'guest' });
    await page.goto('/units/orbat');
    await expect(page).toHaveURL(/\/login$/);
});

test('phone ORBAT is a vertical tree and the unit page has no path', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockApi(page, { role: 'member', extra: unitsApi() });
    await page.goto('/units/orbat');
    await expect(page.locator('.u8v .u8n')).toHaveCount(16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await page.goto('/units/air-troop');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Air Troop');
    await expect(page.getByRole('navigation', { name: 'Unit path' })).toHaveCount(0);
});

test('all ORBAT navigation links remain reachable at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await mockApi(page, { role: 'member', extra: unitsApi() });
    await page.goto('/units/orbat');
    const tabs = page.locator('.u6stabs');
    await expect(page.getByRole('link', { name: 'Auxiliary ORBAT' })).toBeVisible();
    const reachable = await tabs.evaluate(element => {
        const link = element.querySelector('a:last-child') as HTMLElement;
        return link.offsetLeft + link.offsetWidth <= element.clientWidth || element.scrollWidth > element.clientWidth && getComputedStyle(element).overflowX === 'auto';
    });
    expect(reachable).toBe(true);
    await page.getByRole('link', { name: 'Auxiliary ORBAT' }).click();
    await expect(page).toHaveURL(/\/units\/auxiliary$/);
});

for (const fontSize of [null, 22]) {
    test(`direct navigation to the Auxiliary ORBAT shows its selected tab at 320px${fontSize ? ` with ${fontSize}px tab text` : ''}`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        if (fontSize) await page.addInitScript(size => document.addEventListener('DOMContentLoaded', () => {
            const style = document.createElement('style');
            style.textContent = `.app-units .u6stabs a{font-size:${size}px}`;
            document.head.append(style);
        }), fontSize);
        await mockApi(page, { role: 'member', extra: unitsApi() });
        await page.goto('/units/auxiliary');
        const selected = page.getByRole('link', { name: 'Auxiliary ORBAT' });
        await expect(selected).toHaveAttribute('aria-current', 'page');
        await expect.poll(() => page.locator('.u6stabs').evaluate(nav => {
            const tab = nav.querySelector('a[aria-current="page"]')!.getBoundingClientRect();
            const view = nav.getBoundingClientRect();
            return tab.left >= view.left && tab.right <= Math.min(view.right, window.innerWidth);
        })).toBe(true);
    });
}
