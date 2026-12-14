import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { personnelMocks } from './personnel-mocks';

const routes = ['/personnel/roster', '/personnel/loas', '/personnel/discharges', '/personnel/discharges?filter=Ruben'];
const widths = [320, 375, 640, 768, 1024, 1280, 1440, 1920];

for (const route of routes) {
    test(`${route} has no horizontal overflow from 320 to 1920`, async ({ page }) => {
        await page.clock.setFixedTime(new Date('2026-10-28T10:00:00Z'));
        await mockApi(page, { role: 'admin', extra: personnelMocks().handlers });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(route);
        await page.getByTestId('personnel').waitFor();
        await page.waitForLoadState('networkidle');
        const overflow: Record<number, number> = {};
        for (const width of widths) {
            await page.setViewportSize({ width, height: 900 });
            overflow[width] = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        }
        expect(overflow).toEqual(Object.fromEntries(widths.map(width => [width, 0])));
    });
}
