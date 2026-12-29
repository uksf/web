import { expect, test, type Page } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';

test.describe.configure({ mode: 'parallel' });

const kinds = ['.loa-item', '.lgx', '.m7u', '.kr', '.p1tr', '.p1pr', '.rcr', '.lc-r', 'a.cl', '.lrow:not(.tile)'];
const lined = [...kinds, '.p4gr', '.qstrip', ':is(.loa-item, .lgx) > *'].join(', ');
const still = '.kh, .top, .add, .p1th, .h, :disabled, div.lrow:not(.list-rows *), li.lrow:not(.list-rows *), .loa-item:not(:has(> button.lrow, .qname))';

const rowsOf = (kind: string) => `:is(${kind}):not(:is(.loa-item, .lgx) > *)`;

async function openPage(page: Page, path: string, width: number, role: Parameters<typeof mockApi>[1]['role'] = 'admin') {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(homeNow);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApi(page, { role, extra: sweepHandlers() });
    await page.goto(path);
}

async function readLines(page: Page, kind: string, index: number) {
    return page.evaluate(({ lined, rows, index }) => {
        const shown = (color: string) => !/^(transparent|rgba\(.*, 0\))$/.test(color);
        const row = document.querySelectorAll<HTMLElement>(rows)[index]!;
        const box = row.getBoundingClientRect();
        const lines = [...document.querySelectorAll<HTMLElement>(lined)].flatMap((item, order) => {
            const other = item.getBoundingClientRect();
            const style = getComputedStyle(item);
            const across = Math.min(box.right, other.right) - Math.max(box.left, other.left) > box.width / 2;
            return ([['top', other.top, style.borderTopWidth, style.borderTopColor], ['bottom', other.bottom, style.borderBottomWidth, style.borderBottomColor]] as const)
                .filter(([, , width]) => other.height > 0 && parseFloat(width) > 0)
                .map(([side, edge, , color]) => ({ name: `${side} of ${item.className} ${order}`, shown: shown(color), touches: across && (Math.abs(edge - box.top) < 1.6 || Math.abs(edge - box.bottom) < 1.6) }));
        });
        const lit = [...document.querySelectorAll<HTMLElement>(lined)].filter(item => shown(getComputedStyle(item, '::after').backgroundColor));
        const mine = (item: HTMLElement) => item === row || item.parentElement === row;
        return {
            self: lit.some(mine),
            others: lit.filter(item => !mine(item) && !item.matches('.on, .op, .act, [aria-current], [aria-pressed="true"]')).map(item => item.className),
            covers: lit.filter(item => getComputedStyle(item, '::before').content !== 'none').map(item => item.className),
            lines
        };
    }, { lined, rows: rowsOf(kind), index });
}

async function hoverProblems(page: Page, kind: string, index: number, lights: boolean) {
    const name = `${kind} ${index}`;
    const row = page.locator(rowsOf(kind)).nth(index);
    await row.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const before = await readLines(page, kind, index);
    await row.hover({ position: { x: 3, y: 3 } });
    const { self, others, covers, lines } = await readLines(page, kind, index);
    const wasShown = new Set(before.lines.filter(line => line.shown).map(line => line.name));
    return [
        ...self === lights ? [] : [`${name} is ${lights ? 'not ' : ''}lit`],
        ...others.map(other => `${name} also lights ${other}`),
        ...covers.map(cover => `${name} is covered by ${cover}`),
        ...lines.filter(line => lights && line.touches && line.shown).map(line => `${name} keeps the ${line.name}`),
        ...lines.filter(line => !(lights && line.touches) && !line.shown && wasShown.has(line.name)).map(line => `${name} hides the ${line.name}`)
    ];
}

async function sweepRows(page: Page) {
    const problems: string[] = [];
    const hovered: string[] = [];
    for (const kind of kinds) {
        const rows = await page.locator(rowsOf(kind)).evaluateAll((items, still) => items.map((item, index) => ({ index, tall: item.getBoundingClientRect().height > 0, lights: !item.matches(still) })).filter(row => row.tall), still);
        for (const lights of [true, false]) {
            const same = rows.filter(row => row.lights === lights).map(row => row.index);
            if (lights && same.length) hovered.push(kind);
            for (const index of kind === '.m7u' ? same : new Set([same[0], same[1], same.at(-1)])) if (index !== undefined) problems.push(...await hoverProblems(page, kind, index, lights));
        }
    }
    return { problems, hovered };
}

for (const route of sweepRoutes()) test(`a hovered row on ${route.path} hides its own divider lines and no others`, async ({ page }) => {
    test.setTimeout(90_000);
    await openPage(page, route.path, 1440, route.role);
    expect(await routeMarkerShown(page, route.text), `"${route.text}" is not shown`).toBe(true);
    const { problems } = await sweepRows(page);
    expect(problems, problems.join('\n')).toEqual([]);
});

const places: [kind: string, path: string, width: number][] = [
    ['.loa-item', '/personnel/loas', 1440], ['.loa-item', '/personnel/loas', 375], ['.lgx', '/admin/audit', 1440], ['.lgx', '/admin/audit', 375], ['.m7u', '/command/members?group=true', 1440],
    ['.kr', '/command/ranks', 1440], ['.p1tr', '/units/roster', 1440], ['.p1pr', '/units/roster', 375], ['.rcr', '/recruitment', 1440], ['.lc-r', '/admin/lifecycle', 1440], ['a.cl', '/operations/campaigns', 1440]
];

for (const [kind, path, width] of places) test(`a hovered ${kind} row on ${path} at ${width}px hides its own divider lines and no others`, async ({ page }) => {
    test.setTimeout(90_000);
    await openPage(page, path, width);
    await expect(page.locator(rowsOf(kind)).nth(1)).toBeVisible();
    const { problems, hovered } = await sweepRows(page);
    expect(problems, problems.join('\n')).toEqual([]);
    expect(hovered).toContain(kind);
});

for (const width of [1440, 375]) test(`an absence the reader may not open keeps its lines at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await openPage(page, '/personnel/loas', width, 'member');
    const closed = rowsOf('.loa-item:not(:has(> button.lrow, .qname))');
    await expect(page.locator(closed).nth(1)).toBeVisible();
    const indexes = await page.locator(rowsOf('.loa-item')).evaluateAll(items => items.flatMap((item, index) => item.querySelector('.qname, button.lrow') ? [] : [index]));
    const problems: string[] = [];
    for (const index of indexes) problems.push(...await hoverProblems(page, '.loa-item', index, false));
    expect(problems, problems.join('\n')).toEqual([]);
});

const chosen: [kind: string, path: string, width: number][] = [['.lgx', '/admin/audit', 1440], ['.lgx', '/admin/audit', 375], ['.loa-item', '/personnel/loas', 1440], ['.loa-item', '/personnel/loas', 375], ['.lrow:not(.tile)', '/personnel/discharges', 1440], ['.lrow:not(.tile)', '/command/members', 1440]];

for (const [kind, path, width] of chosen) test(`an open or selected ${kind} row on ${path} at ${width}px hides the lines around it`, async ({ page }) => {
    await openPage(page, path, width);
    const row = page.locator(rowsOf(kind)).nth(2);
    await row.click({ position: { x: 24, y: 12 } });
    await expect(row.locator('xpath=descendant-or-self::*[contains(concat(" ", @class, " "), " on ") or contains(concat(" ", @class, " "), " op ")]').first()).toBeVisible();
    await page.mouse.move(0, 0);
    await expect.poll(async () => (await readLines(page, kind, 2)).lines.filter(line => line.touches && line.shown).map(line => line.name)).toEqual([]);
});
