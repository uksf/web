import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './mock-api';
import { opsData, opsHandlers } from './ops-missions/handlers';
import { personnelMocks } from './personnel/personnel-mocks';

const divider = '1px rgba(255, 240, 210, 0.06)';
const hidden = '1px rgba(0, 0, 0, 0)';

async function rowLines(page: Page, selector: string) {
    await expect(page.locator(selector).first()).toBeVisible();
    return page.locator(selector).evaluateAll(rows => rows.map((row, index) => {
        const style = getComputedStyle(row);
        const next = rows[index + 1]?.getBoundingClientRect().top;
        return {
            top: style.borderTopWidth,
            bottom: `${style.borderBottomWidth} ${style.borderBottomColor}`,
            gap: next === undefined ? 0 : Math.round(next - row.getBoundingClientRect().bottom)
        };
    }));
}

function expectOneDividerPerRow(lines: Awaited<ReturnType<typeof rowLines>>) {
    expect(lines.length).toBeGreaterThan(2);
    lines.forEach((line, index) => expect(line, `row ${index + 1} of ${lines.length}`)
        .toEqual({ top: '0px', bottom: index === lines.length - 1 ? hidden : divider, gap: 0 }));
}

test('discharges show one divider between rows and no border on the rejoin label', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'admin', extra: personnelMocks().handlers });
    await page.goto('/personnel/discharges');
    expectOneDividerPerRow(await rowLines(page, '.p1dl .p1dr'));
    await expect(page.locator('.p1dl .lb.tint').first()).toHaveCSS('border-top-width', '0px');
    const row = page.locator('.p1dl .p1dr').first();
    await row.hover();
    await expect(row).toHaveCSS('border-bottom-color', 'rgba(255, 240, 210, 0.06)');
});

test('mission files show one divider between rows and the first row starts below the header', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/missions');
    expectOneDividerPerRow(await rowLines(page, '.rows3 > .tr'));
    const header = await page.locator('.pn.tbl > .tr.th').boundingBox();
    const first = await page.getByTestId('file-row').first().boundingBox();
    expect(first?.y).toBeCloseTo((header?.y ?? 0) + (header?.height ?? 0), 0);
});
