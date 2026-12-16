import { expect, test, type Page } from '@playwright/test';
import { deepLinks } from '../../src/app/route-paths';
import { everyPath } from '../route-inventory';
import { auditControls, horizontalOverflow, type ControlProblem } from './control-audit';
import { mockApi, type Role } from './mock-api';

const widths = [{ name: 'desktop', width: 1280, height: 900 }, { name: 'phone', width: 375, height: 812 }];
const paths = [...everyPath(), ...deepLinks];

async function settle(page: Page) {
    await page.locator('[data-testid="shell"]').waitFor();
    await page.locator('#main').waitFor();
    await page.waitForLoadState('networkidle');
}

async function audit(page: Page, label: string, found: { at: string; problems: ControlProblem[] }[]) {
    const problems = await auditControls(page);
    const overflow = await horizontalOverflow(page);
    if (overflow > 0) problems.push({ tag: 'html', className: '', text: '', reason: `horizontal overflow ${overflow}px` });
    if (problems.length) found.push({ at: label, problems });
}

for (const role of ['member', 'admin'] as Role[]) {
    for (const size of widths) {
        test(`every route has only real controls as ${role} on ${size.name}`, async ({ page }) => {
            test.setTimeout(paths.length * 6000);
            await page.setViewportSize({ width: size.width, height: size.height });
            await mockApi(page, { role });
            const found: { at: string; problems: ControlProblem[] }[] = [];
            for (const path of paths) {
                await page.goto(path);
                await settle(page);
                expect(page.url(), path).not.toMatch(/\.html|\/__boards/);
                await audit(page, `${path} -> ${new URL(page.url()).pathname}`, found);
            }
            await page.goto('/home');
            await settle(page);
            await page.getByRole('button', { name: /^Notifications/ }).click();
            await page.getByRole('dialog', { name: 'Notifications' }).waitFor();
            await audit(page, '/home notifications open', found);
            await page.getByRole('button', { name: 'Profile menu' }).click();
            await page.getByRole('menu').waitFor();
            await audit(page, '/home profile menu open', found);
            if (size.name === 'phone' && await page.getByRole('button', { name: 'More' }).count()) {
                await page.keyboard.press('Escape');
                await page.getByRole('button', { name: 'More' }).click();
                await audit(page, '/home more open', found);
            }
            expect(found).toEqual([]);
        });
    }
}

test('the audit flags a static board picture', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/__boards/home');
    await page.locator('[data-testid="home"]').waitFor();
    const reasons = (await auditControls(page)).map(problem => `${problem.tag}.${problem.className.split(' ')[0]} ${problem.reason}`);
    expect(reasons).toContain('span.btn styled as .btn');
    expect(reasons.some(reason => reason.includes('href Home-2-Notifications.dc.html'))).toBe(true);
});
