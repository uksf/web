import { expect, test, type Locator } from '@playwright/test';
import { mockApi } from './mock-api';
import { opsHandlers, opsData } from './ops-missions/handlers';
import { archivedFiles } from './ops-missions/fixtures';

async function maskAlphaAt(rows: Locator, y: number) {
    return rows.evaluate((element, at) => {
        const stops = [...getComputedStyle(element).maskImage.matchAll(/(rgba?\([^)]*\))\s+(-?[\d.]+)px/g)]
            .map(([, colour, offset]) => ({ alpha: colour.startsWith('rgba') ? Number(colour.split(',')[3].replace(')', '')) : 1, offset: Number(offset) }));
        if (stops.length !== 2) return `unexpected mask ${getComputedStyle(element).maskImage}`;
        const local = at - element.getBoundingClientRect().top;
        const [from, to] = stops;
        if (local <= from.offset) return from.alpha;
        if (local >= to.offset) return to.alpha;
        return from.alpha + (to.alpha - from.alpha) * (local - from.offset) / (to.offset - from.offset);
    }, y);
}

test('rows fade out beneath the transparent pinned bar and Back to top returns to the top', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData({ archived: archivedFiles(593) })) });
    await page.goto('/operations/missions?view=archived');
    await expect(page.getByTestId('file-row').first()).toBeVisible();
    const backToTop = page.getByRole('button', { name: 'Back to top' });
    await expect(backToTop).toHaveCount(0);
    await page.locator('#main').hover();
    await page.mouse.wheel(0, 900);
    await expect(page.locator('.mission-files-page.is-scrolled')).toBeAttached();
    await expect.poll(() => page.evaluate(() => document.getElementById('main')?.scrollTop ?? 0)).toBeGreaterThan(600);
    const toolbar = page.locator('.mtb');
    const head = page.locator('.pn.tbl > .tr.th');
    await expect(toolbar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(toolbar).toHaveCSS('box-shadow', 'none');
    await expect(head).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(head).toHaveCSS('background-image', 'none');
    const barBottom = await head.evaluate(element => element.getBoundingClientRect().bottom);
    const rows = page.locator('.rows3');
    expect(await maskAlphaAt(rows, barBottom - 8)).toBe(0);
    expect(await maskAlphaAt(rows, barBottom + 32)).toBeCloseTo(0.5, 1);
    expect(await maskAlphaAt(rows, barBottom + 80)).toBe(1);
    await expect(backToTop).toBeVisible();
    await backToTop.click();
    await expect.poll(() => page.evaluate(() => document.getElementById('main')?.scrollTop ?? -1)).toBe(0);
    await expect(backToTop).toHaveCount(0);
});
