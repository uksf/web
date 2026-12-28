import { expect, test } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';
import { sweepRoutes } from './sweep-routes';

type Spacing = { size: string; track: string; top: number; tabs: number | null; gap: number | null };

const phoneTabs: Spacing = { size: '24px', track: '-0.4px', top: 18, tabs: 61.6, gap: 16 };
const phoneUnits: Spacing = { ...phoneTabs, tabs: 55.6 };
const wideTabs: Spacing = { size: '24px', track: '-0.4px', top: 23, tabs: 18, gap: 17 };
const plain: Spacing = { size: '24px', track: '-0.4px', top: 18, tabs: null, gap: null };
const board: Spacing = { ...plain, top: 22.2 };

const cases: [string, Spacing, Spacing][] = [
    ['/admin/audit', phoneTabs, wideTabs],
    ['/command/requests', phoneTabs, wideTabs],
    ['/command/requests/history', phoneTabs, wideTabs],
    ['/command/members', phoneTabs, wideTabs],
    ['/modpack/guide', phoneTabs, wideTabs],
    ['/operations/campaigns', phoneTabs, wideTabs],
    ['/operations/missions', phoneTabs, wideTabs],
    ['/operations/servers', phoneTabs, wideTabs],
    ['/operations/aar', phoneTabs, wideTabs],
    ['/personnel/loas', phoneTabs, wideTabs],
    ['/units/orbat', phoneUnits, wideTabs],
    ['/information', plain, plain],
    ['/information/boards', plain, plain],
    ['/information/boards/unit-tasks', board, board],
    ['/recruitment', plain, plain],
    ['/units/air-troop', { size: '26px', track: '-0.4px', top: 21, tabs: null, gap: null }, { size: '32px', track: '-0.4px', top: 53.5, tabs: null, gap: null }],
    ['/recruitment/tom', { size: '24px', track: '-1px', top: 18, tabs: null, gap: null }, { size: '30px', track: '-1px', top: 19.5, tabs: null, gap: null }],
    ['/information/about', { size: '34px', track: '-0.8px', top: 100.7, tabs: null, gap: null }, { size: '52px', track: '-1.4px', top: 228.1, tabs: null, gap: null }],
    ['/application', { size: '26px', track: '-1px', top: 104, tabs: null, gap: null }, { size: '30px', track: '-1px', top: 105.5, tabs: null, gap: null }]
];

for (const [path, phone, wide] of cases) {
    for (const [width, expected] of [[375, phone], [640, wide], [768, wide], [1023, wide], [1440, wide]] as const) {
        if (path === '/information/about' && width === 640) continue;
        test(`${path} has the board's title and spacing at ${width}px`, async ({ page }) => {
            const route = sweepRoutes().find(entry => entry.path === path);
            expect(route, `${path} is not in sweep-routes.ts`).toBeDefined();
            await page.setViewportSize({ width, height: 900 });
            await page.clock.setFixedTime(homeNow);
            await mockApi(page, { role: route!.role, extra: sweepHandlers() });
            await page.goto(path);
            await expect(page.locator('#main h1').first()).toBeVisible();
            await expect.poll(() => page.evaluate((): Spacing => {
                const round = (value: number) => Math.round(value * 10) / 10;
                const main = document.querySelector('#main')!;
                const title = main.querySelector('h1')!;
                const tabs = main.querySelector(':is(.p1tabs, .u6stabs)');
                const body = tabs?.nextElementSibling ?? tabs?.parentElement?.nextElementSibling;
                const top = main.getBoundingClientRect().y;
                const style = getComputedStyle(title);
                return {
                    size: style.fontSize,
                    track: style.letterSpacing,
                    top: round(title.getBoundingClientRect().y - top),
                    tabs: tabs ? round(tabs.getBoundingClientRect().y - top) : null,
                    gap: tabs && body ? round(body.getBoundingClientRect().y - tabs.getBoundingClientRect().bottom) : null
                };
            }), { message: `${path} at ${width}px` }).toEqual(expected);
        });
    }
}

for (const width of [640, 1023, 1440]) {
    test(`the Docs tree and reading column touch at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, { role: 'member', extra: sweepHandlers() });
        await page.goto('/information/docs');
        const tree = page.locator('.info-docs aside.tr');
        await expect(tree).toBeVisible();
        expect(await tree.evaluate(aside => document.querySelector('.info-docs .rd')!.getBoundingClientRect().x - aside.getBoundingClientRect().right)).toBe(0);
    });
}

test('the phone About hero draws its own sand figure at the board size', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await mockApi(page, { role: 'member', extra: sweepHandlers() });
    await page.goto('/information/about');
    const sand = page.locator('.info-about .hero canvas');
    await expect(sand).toHaveAttribute('data-sand', 'about-phone');
    await expect.poll(() => sand.evaluate(canvas => canvas instanceof HTMLCanvasElement ? [canvas.width, canvas.height] : null)).toEqual([343, 320]);
    expect(await sand.evaluate(canvas => { const box = canvas.getBoundingClientRect(); return [box.width, box.height]; })).toEqual([343, 320]);
});
