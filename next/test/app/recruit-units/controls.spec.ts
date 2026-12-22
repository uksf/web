import { expect, test, type Page } from '@playwright/test';
import { auditControls, horizontalOverflow, type ControlProblem } from '../control-audit';
import { mockApi, type MockOptions } from '../mock-api';
import { recruiterOptions } from './rec-mock';
import { unitsApi } from './units-fixtures';

type Found = { at: string; problems: ControlProblem[] };

const widths = [320, 375, 640, 768, 1024, 1280, 1440, 1920];

async function routeReady(page: Page, path: string, timeout?: number) {
    if (path === '/recruitment') {
        await expect(page.getByTestId('applicant-card').first()).toBeVisible({ timeout });
        if ((page.viewportSize()?.width ?? 0) < 640) await expect(page.getByRole('tab', { name: 'History' })).toBeVisible({ timeout });
        else await expect(page.getByRole('textbox', { name: 'Search history' })).toBeVisible({ timeout });
    } else if (path.startsWith('/recruitment/')) {
        await expect(page.getByTestId('application-dates')).toBeVisible({ timeout });
        const chat = (page.viewportSize()?.width ?? 0) < 640 ? /SR1 chat/ : /Recruiter chat/;
        await expect(page.getByRole('tab', { name: chat })).toBeVisible({ timeout });
    } else if (path === '/units/air-troop') {
        await expect(page.getByRole('heading', { name: 'Air Troop' })).toBeVisible({ timeout });
        await expect(page.getByRole('button', { name: 'Back' })).toBeVisible({ timeout });
    } else {
        await expect(page.getByTestId('orbat').locator('.u8n').first()).toBeVisible({ timeout });
        await expect(page.getByRole('navigation', { name: 'ORBAT views' }).getByRole('link', { name: 'Auxiliary ORBAT' })).toBeAttached({ timeout });
    }
}

async function audit(page: Page, label: string, found: Found[]) {
    await page.locator('#main').waitFor();
    await page.waitForLoadState('networkidle');
    const problems = await auditControls(page);
    const overflow = await horizontalOverflow(page);
    if (overflow > 0) problems.push({ tag: 'html', className: '', text: '', reason: `horizontal overflow ${overflow}px` });
    if (problems.length) found.push({ at: label, problems });
}

const sections: { name: string; options: () => MockOptions; paths: string[] }[] = [
    { name: 'recruitment', options: () => recruiterOptions({ lead: true }).mock, paths: ['/recruitment', '/recruitment/tom', '/recruitment/zach', '/recruitment/leo'] },
    { name: 'units', options: () => ({ role: 'member', extra: unitsApi() }), paths: ['/units/orbat', '/units/secondary', '/units/auxiliary', '/units/air-troop'] }
];

for (const section of sections) {
    test(`${section.name} pages have only real controls and no overflow from 320 to 1920`, async ({ page }) => {
        test.setTimeout(240_000);
        await mockApi(page, section.options());
        const found: Found[] = [];
        for (const width of widths) {
            await page.setViewportSize({ width, height: 900 });
            for (const path of section.paths) {
                await page.goto(path);
                await routeReady(page, path);
                await audit(page, `${path} @${width}`, found);
            }
        }
        expect(found).toEqual([]);
    });
}

test('route audit rejects a failed recruitment response', async ({ page }) => {
    await mockApi(page, recruiterOptions({ failActive: true }).mock);
    await page.goto('/recruitment');
    await expect(page.getByText('Active applications failed to load')).toBeVisible();
    await expect(routeReady(page, '/recruitment', 400)).rejects.toThrow('applicant-card');
});

test('recruitment dialogs and tabs have only real controls', async ({ page }) => {
    await mockApi(page, recruiterOptions({ lead: true }).mock);
    const found: Found[] = [];
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/recruitment/tom');
    await page.getByRole('button', { name: 'Reject' }).click();
    await audit(page, 'reject dialog', found);
    await page.keyboard.press('Escape');
    await page.getByRole('combobox', { name: 'SR1' }).click();
    await audit(page, 'SR1 menu', found);
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: /Recruiter chat/ }).click();
    await audit(page, 'recruiter chat', found);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/recruitment');
    for (const tab of ['History', 'Statistics']) {
        await page.getByRole('tab', { name: tab }).click();
        await audit(page, `phone ${tab}`, found);
    }
    expect(found).toEqual([]);
});
