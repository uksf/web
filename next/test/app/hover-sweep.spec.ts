import { expect, test } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';

test.describe.configure({ mode: 'parallel' });

for (const route of sweepRoutes()) test(`every kind of control on ${route.path} has a name and a hover state`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.setFixedTime(homeNow);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApi(page, { role: route.role, extra: sweepHandlers() });
    await page.goto(route.path);
    expect(await routeMarkerShown(page, route.text), `"${route.text}" is not shown`).toBe(true);
    const targets = await page.evaluate(() => {
        const skipped = ':disabled, [aria-disabled="true"], [aria-current]:not([aria-current="false"]), [aria-selected="true"], .lrow.on';
        const kinds = new Set<string>();
        const found: { kind: string; unnamed: boolean }[] = [];
        document.querySelectorAll('button, a[href], [role="button"], [role="switch"], [role="tab"], [role="combobox"]').forEach(element => {
            const box = element.getBoundingClientRect();
            if (!box.width || !box.height || getComputedStyle(element).visibility === 'hidden' || element.closest('[inert]') || element.matches(skipped)) return;
            const icons = [...element.querySelectorAll('.mi')].map(icon => icon.textContent ?? '').join('').trim();
            const iconOnly = (!!icons && icons === (element.textContent ?? '').trim()) || element.matches('.mi');
            const unnamed = iconOnly && !element.getAttribute('aria-label') && !element.getAttribute('title');
            const kind = `${element.tagName.toLowerCase()}.${element.className} in .${element.parentElement?.className ?? ''}`;
            if (kinds.has(kind) && !unnamed) return;
            kinds.add(kind);
            element.setAttribute('data-hover', String(found.length));
            found.push({ kind, unnamed });
        });
        return found;
    });
    const look = (index: number) => page.evaluate(at => {
        const element = document.querySelector(`[data-hover="${at}"]`);
        if (!element) return 'gone';
        return [element, ...element.querySelectorAll('*')].map(part => {
            const style = getComputedStyle(part);
            return [style.backgroundColor, style.backgroundImage, style.color, style.textDecorationLine].join('|');
        }).join('\n');
    }, index);
    const problems = targets.filter(target => target.unnamed).map(target => `no name: ${target.kind}`);
    for (const [index, { kind }] of targets.entries()) {
        const control = page.locator(`[data-hover="${index}"]`);
        await page.mouse.move(0, 0);
        const before = await look(index);
        if (before === 'gone') continue;
        const failure = await control.hover({ timeout: 2000 }).then(() => '', (error: unknown) => error instanceof Error ? error.message.split('\n')[0] : String(error));
        if (failure) {
            problems.push(`not reached: ${kind}: ${failure}`);
            continue;
        }
        const changed = await expect.poll(() => look(index), { timeout: 1000 }).not.toBe(before).then(() => true, () => false);
        if (!changed) problems.push(`no hover state: ${kind}`);
    }
    expect(problems, problems.join('\n')).toEqual([]);
});
