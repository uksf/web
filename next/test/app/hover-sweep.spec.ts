import { expect, test } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';

test.describe.configure({ mode: 'parallel' });

for (const route of sweepRoutes()) test(`every kind of control on ${route.path} has one hover state, a square icon button and a tooltip`, async ({ page }) => {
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
        const found: { kind: string; unnamed: boolean; iconOnly: boolean; boxed: boolean; chosen: boolean; oddSize: string; inRow: boolean }[] = [];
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
            const own = element.matches('.hd, .hdl, .tg, .ins, .pl, .shot, .ic, .av, .ck, .cb') || !!element.closest('.rl, .chp, .inp, .inp2, .tb, .end, .pager, .arr');
            const size = `${Math.round(box.width)}x${Math.round(box.height)}`;
            const boxed = element.matches('.icb, .gb, .gd, .b1, .b2, .b3, .btn, .ui-btn, .rwa, .pl, .ins, .cb, .sw, .m6sw, .add10 > *, .pager > *') || !!element.closest('.pager');
            const row = element.parentElement?.closest('.lrow, .kr, .lgx');
            const oddSize = iconOnly && !own && !['28x28', '36x36'].includes(size) ? size : '';
            found.push({ kind, unnamed, iconOnly, boxed, chosen: element.matches('.on'), oddSize, inRow: !!row });
        });
        return found;
    });
    const look = (index: number) => page.evaluate(at => {
        const element = document.querySelector(`[data-hover="${at}"]`);
        if (!element) return 'gone';
        const row = element.parentElement?.closest('.lrow, .kr, .lgx');
        return [element, ...element.querySelectorAll('*'), ...(row ? [row] : [])].flatMap(part => [undefined, '::after', '::before'].map(pseudo => getComputedStyle(part, pseudo))).map(style => {
            return [style.backgroundColor, style.backgroundImage, style.color, style.textDecorationLine, style.boxShadow, style.filter].join('|');
        }).join('\n');
    }, index);
    const paint = (index: number) => page.evaluate(at => {
        const style = getComputedStyle(document.querySelector(`[data-hover="${at}"]`)!);
        return `${style.backgroundColor} ${style.backgroundImage}`;
    }, index);
    const problems = targets.filter(target => target.unnamed).map(target => `no name: ${target.kind}`);
    problems.push(...targets.filter(target => target.oddSize).map(target => `icon button is ${target.oddSize}: ${target.kind}`));
    for (const [index, { kind, iconOnly, boxed, chosen, inRow }] of targets.entries()) {
        const control = page.locator(`[data-hover="${index}"]`);
        await page.mouse.move(0, 0);
        const before = await look(index);
        if (before === 'gone') continue;
        const plain = await paint(index);
        const failure = await control.hover({ timeout: 2000 }).then(() => '', (error: unknown) => error instanceof Error ? error.message.split('\n')[0] : String(error));
        if (failure) {
            problems.push(`not reached: ${kind}: ${failure}`);
            continue;
        }
        const changed = chosen || await expect.poll(() => look(index), { timeout: 1000 }).not.toBe(before).then(() => true, () => false);
        if (!changed) problems.push(`no hover state: ${kind}`);
        if (inRow && !boxed && await paint(index) !== plain) problems.push(`a second highlight inside a row: ${kind}`);
        if (iconOnly && !await page.getByRole('tooltip').waitFor({ timeout: 1500 }).then(() => true, () => false)) problems.push(`no tooltip: ${kind}`);
    }
    expect(problems, problems.join('\n')).toEqual([]);
});
