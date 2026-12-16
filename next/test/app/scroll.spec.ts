import { expect, test, type Page } from '@playwright/test';
import { deepLinks } from '../../src/app/route-paths';
import { everyPath } from '../route-inventory';
import { mockApi } from './mock-api';
import { checkScroll } from './scroll-check';

const sizes = [
    { name: '1440x900', width: 1440, height: 900 },
    { name: '1366x768', width: 1366, height: 768 },
    { name: '375x812', width: 375, height: 812 }
];

const allPaths = [...new Set([...everyPath(), ...deepLinks])];
const paths = process.env.SCROLL_ONLY ? allPaths.filter(path => process.env.SCROLL_ONLY!.split('|').includes(path.split('?')[0])) : allPaths;

async function settle(page: Page) {
    await page.locator('[data-testid="shell"]').waitFor();
    await page.locator('#main').waitFor();
    await page.waitForLoadState('networkidle');
}

for (const size of sizes) {
    test(`long content stays fully visible at ${size.name}`, async ({ page }) => {
        test.setTimeout(Math.max(paths.length, 1) * 8000);
        await page.setViewportSize({ width: size.width, height: size.height });
        await mockApi(page, { role: 'admin' });
        const found: string[] = [];
        for (const path of paths) {
            try {
                await page.goto(path);
                await settle(page);
            } catch (error) {
                found.push(`${path}: did not render (${error instanceof Error ? error.message : String(error)})`);
                continue;
            }
            const problems = await page.evaluate(checkScroll);
            if (problems.length) found.push(`${path} -> ${new URL(page.url()).pathname}: ${problems.join(' | ')}`);
        }
        expect(found).toEqual([]);
    });
}
