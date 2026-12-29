import { expect, test, type Page } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';

test.describe.configure({ mode: 'parallel' });

const kinds = ['.loa-item', '.lgx', '.p4gr', '.qstrip', '.m7u', '.kr', '.p1tr', '.p1pr', '.rcr', '.lc-r', 'a.cl', '.lrow:not(.tile)'];
const wrapped = ':is(.loa-item, .lgx) > *';

async function litRows(page: Page, kind: string, index: number) {
    return page.evaluate(({ all, kind, index, wrapped }) => {
        const shown = (color: string) => !/^(transparent|rgba\(.*, 0\))$/.test(color);
        const rows = [...document.querySelectorAll<HTMLElement>(all)];
        const lit = rows.filter(row => shown(getComputedStyle(row, '::after').backgroundColor));
        const row = [...document.querySelectorAll<HTMLElement>(kind)].filter(item => !item.matches(wrapped))[index]!;
        const box = row.getBoundingClientRect();
        const lines = [...document.querySelectorAll<HTMLElement>(`${all}, ${wrapped}`)].filter(item => {
            const other = item.getBoundingClientRect();
            const style = getComputedStyle(item);
            const across = Math.min(box.right, other.right) - Math.max(box.left, other.left) > box.width / 2;
            const near = (edge: number) => Math.abs(edge - box.top) < 1.6 || Math.abs(edge - box.bottom) < 1.6;
            const top = near(other.top) && parseFloat(style.borderTopWidth) > 0 && shown(style.borderTopColor);
            const bottom = near(other.bottom) && parseFloat(style.borderBottomWidth) > 0 && shown(style.borderBottomColor);
            return across && other.height > 0 && (top || bottom);
        }).map(item => item.className);
        const covers = lit.filter(item => getComputedStyle(item, '::before').content !== 'none').map(item => item.className);
        return { self: lit.some(item => item === row || item.parentElement === row), others: lit.filter(item => item !== row && item.parentElement !== row && !item.matches('.on, .op, .act, [aria-current], [aria-pressed="true"]')).map(item => item.className), lines, covers };
    }, { all: kinds.join(', '), kind, index, wrapped });
}

for (const route of sweepRoutes()) test(`a hovered row on ${route.path} hides its divider lines and is the only lit row`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.setFixedTime(homeNow);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApi(page, { role: route.role, extra: sweepHandlers() });
    await page.goto(route.path);
    expect(await routeMarkerShown(page, route.text), `"${route.text}" is not shown`).toBe(true);
    const problems: string[] = [];
    for (const kind of kinds) {
        const rows = await page.evaluate(({ kind, wrapped }) => [...document.querySelectorAll<HTMLElement>(kind)].filter(item => !item.matches(wrapped)).map((item, index) => {
            const still = item.matches('.kh, .top, .add, .p1th, .h, .p4ax, :disabled, :has(input)') || (item.matches('.p4gr, .qstrip') && !item.querySelector('.qname')) || (item.matches('.lrow') && !item.matches('.list-rows .lrow, a, button'));
            return item.getBoundingClientRect().height && !still ? index : -1;
        }).filter(index => index >= 0), { kind, wrapped });
        for (const index of new Set([rows[0], rows[1], rows.at(-1)])) {
            if (index === undefined) continue;
            const row = page.locator(`:is(${kind}):not(${wrapped})`).nth(index);
            await row.hover({ position: { x: 3, y: 3 } });
            const { self, others, lines, covers } = await litRows(page, kind, index);
            if (!self) problems.push(`${kind} ${index} is not lit`);
            if (others.length) problems.push(`${kind} ${index} also lights ${others.join(', ')}`);
            if (lines.length) problems.push(`${kind} ${index} keeps a line from ${lines.join(', ')}`);
            if (covers.length) problems.push(`${kind} ${index} is covered by ${covers.join(', ')}`);
        }
    }
    expect(problems, problems.join('\n')).toEqual([]);
});
