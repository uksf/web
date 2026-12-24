import { expect, test } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';

test.describe.configure({ mode: 'parallel' });

for (const route of sweepRoutes()) test(`choosing an item on ${route.path} does not move its text`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.setFixedTime(homeNow);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApi(page, { role: route.role, extra: sweepHandlers() });
    const open = async () => {
        await page.goto(route.path);
        expect(await routeMarkerShown(page, route.text), `"${route.text}" is not shown`).toBe(true);
    };
    const kinds = () => page.evaluate(() => {
        const seen = new Map<string, number>();
        const items = [...document.querySelectorAll('#main :is(button, a[href], [role="tab"])')];
        items.forEach((item, index) => {
            const chosen = item.matches('.on, .op, [aria-current]:not([aria-current="false"]), [aria-selected="true"], [aria-pressed="true"], [aria-expanded="true"], :disabled');
            const selectable = item.matches('.lrow, [role="tab"], [aria-pressed], [aria-expanded], [aria-current]');
            const box = item.getBoundingClientRect();
            const kind = `${item.tagName.toLowerCase()}.${item.className} in .${item.parentElement?.className ?? ''}`;
            if (!chosen && selectable && box.width && box.height && !seen.has(kind)) seen.set(kind, index);
        });
        return [...seen];
    });
    const texts = (index: number) => page.evaluate(at => {
        const item = [...document.querySelectorAll('#main :is(button, a[href], [role="tab"])')][at] ?? null;
        const row = item?.closest('.lrow') ?? item;
        if (!row) return null;
        const top = row.getBoundingClientRect().top;
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        const found: Record<string, number> = {};
        while (walker.nextNode()) {
            const text = walker.currentNode.textContent?.trim();
            if (!text || walker.currentNode.parentElement?.closest('.mi')) continue;
            const range = document.createRange();
            range.selectNodeContents(walker.currentNode);
            found[text] ??= range.getBoundingClientRect().top - top;
        }
        return found;
    }, index);
    await open();
    const moved: string[] = [];
    for (const [kind, index] of await kinds()) {
        await open();
        const before = await texts(index);
        const target = page.locator('#main').locator('button, a[href], [role="tab"]').nth(index);
        if (!before || !await target.click({ timeout: 2000 }).then(() => true, () => false)) continue;
        await page.waitForTimeout(150);
        const after = await texts(index);
        if (!after) continue;
        for (const [text, top] of Object.entries(before)) if (text in after && Math.abs(after[text] - top) > 0.5) moved.push(`${kind}: "${text}" moved ${(after[text] - top).toFixed(1)}px`);
    }
    expect(moved, moved.join('\n')).toEqual([]);
});
