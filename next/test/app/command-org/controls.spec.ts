import { expect, test, type Page } from '@playwright/test';
import { auditControls, horizontalOverflow, type ControlProblem } from '../control-audit';
import type { Role } from '../mock-api';
import { mockCommand } from './command-mock';

const widths = [320, 375, 640, 768, 1024, 1280, 1920];
const views: { path: string; open?: (page: Page) => Promise<void> }[] = [
    { path: '/command/members' },
    { path: '/command/members?group=true' },
    { path: '/command/members?member=m-holloway' },
    { path: '/command/units' },
    { path: '/command/units', open: async page => { await page.getByRole('button', { name: /Add unit$/ }).first().click(); } },
    { path: '/command/ranks' },
    { path: '/command/ranks', open: async page => { await page.getByRole('button', { name: /Add rank$/ }).first().click(); } },
    { path: '/command/roles' },
    { path: '/command/training' },
    { path: '/command/training', open: async page => { await page.getByRole('button', { name: /Add training$/ }).first().click(); } }
];

for (const role of ['member', 'admin'] as Role[]) {
    test(`command pages have only real controls and no sideways scroll as ${role}`, async ({ page }) => {
        test.setTimeout(widths.length * views.length * 5000);
        await mockCommand(page, { role });
        const found: { at: string; problems: ControlProblem[] }[] = [];
        for (const width of widths) {
            await page.setViewportSize({ width, height: 900 });
            for (const view of views) {
                await page.goto(view.path);
                await page.locator('#main').waitFor();
                await page.waitForLoadState('networkidle');
                const allowed = new URL(page.url()).pathname.startsWith('/command');
                if (view.open && allowed) await view.open(page);
                const problems = await auditControls(page);
                const overflow = await horizontalOverflow(page);
                if (overflow > 0) problems.push({ tag: 'html', className: '', text: '', reason: `horizontal overflow ${overflow}px` });
                if (problems.length) found.push({ at: `${width} ${view.path}${view.open ? ' opened' : ''} -> ${new URL(page.url()).pathname}`, problems });
            }
        }
        expect(found).toEqual([]);
    });
}
