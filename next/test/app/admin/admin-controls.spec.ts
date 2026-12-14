import { expect, test, type Page } from '@playwright/test';
import { auditControls, horizontalOverflow, type ControlProblem } from '../control-audit';
import { adminApi, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';
import { resourceEvents, resourceHistory, momentSample } from './resource-fixtures';

const pages = ['/admin/audit', '/admin/errors', '/admin/logs', '/admin/discord', '/admin/tools', '/admin/variables', '/admin/servers', '/admin/backups', '/admin/channels', '/admin/resources'];
const widths = [320, 375, 640, 768, 1024, 1280, 1440, 1920];

async function audit(page: Page, label: string, found: { at: string; problems: ControlProblem[] }[]) {
    const problems = await auditControls(page);
    const overflow = await horizontalOverflow(page);
    if (overflow > 0) problems.push({ tag: 'html', className: '', text: '', reason: `horizontal overflow ${overflow}px` });
    if (problems.length) found.push({ at: label, problems });
}

for (const width of widths) {
    test(`every admin page with data has real controls and no overflow at ${width}px`, async ({ page }) => {
        test.setTimeout(120000);
        await page.setViewportSize({ width, height: 900 });
        await adminApi(page, recorder => [
            route(recorder, 'get', '/resources/history', resourceHistory),
            route(recorder, 'get', '/resources/events', resourceEvents),
            route(recorder, 'get', '/resources/sample', momentSample),
            ...adminHandlers(recorder)
        ]);
        const found: { at: string; problems: ControlProblem[] }[] = [];
        for (const path of pages) {
            await page.goto(path);
            await page.locator('[data-testid="admin"]').waitFor();
            await page.waitForLoadState('networkidle');
            await audit(page, path, found);
        }
        await page.getByRole('combobox', { name: 'Recorded run' }).click();
        await page.getByRole('option').first().click();
        await page.locator('.rc2').first().waitFor();
        await audit(page, '/admin/resources recorded run', found);
        expect(found).toEqual([]);
    });
}
