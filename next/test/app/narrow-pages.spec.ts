import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { failedRun, runs } from './admin/page-fixtures';
import { homeNow } from './home/home-fixtures';
import { apiUrl, mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';

test.describe.configure({ mode: 'parallel' });

const sizes = [[375, 800], [768, 1024]] as const;

async function openPage(page: Page, path: string, [width, height]: readonly [number, number], role: 'guest' | 'admin' = 'admin', extra: RequestHandler[] = []) {
    await page.setViewportSize({ width, height });
    await page.clock.setFixedTime(homeNow);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApi(page, { role, extra: [...extra, ...sweepHandlers()] });
    await page.goto(path);
}

const pastTheEdge = (page: Page) => page.evaluate(() => {
    const main = document.querySelector<HTMLElement>('#main') ?? document.documentElement;
    if (main.scrollWidth <= main.clientWidth + 1) return [];
    const edge = main.getBoundingClientRect().left + main.clientWidth;
    return [...main.querySelectorAll<HTMLElement>('*')].filter(item => item.getBoundingClientRect().right > edge + 1)
        .map(item => `${item.tagName} ${item.className} ends ${Math.round(item.getBoundingClientRect().right - edge)}px past the edge`).slice(0, 6);
});

const outsideWindow = (page: Page, selector: string) => page.locator(selector).first().evaluate(item => {
    const box = item.getBoundingClientRect();
    const rail = document.querySelector('#main')!.getBoundingClientRect().left;
    return { left: box.left >= rail, right: box.right <= innerWidth, bottom: box.bottom <= innerHeight };
});
const inside = { left: true, right: true, bottom: true };

for (const size of sizes) for (const route of sweepRoutes()) test(`${route.path} fits a ${size[0]}px screen`, async ({ page }) => {
    await openPage(page, route.path, size, route.role);
    expect(await routeMarkerShown(page, route.text), `"${route.text}" is not shown`).toBe(true);
    await expect(page.locator('.sk')).toHaveCount(0);
    await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0);
    expect(await pastTheEdge(page)).toEqual([]);
});

for (const size of sizes) test(`backup runs and open folders with long names fit a ${size[0]}px screen`, async ({ page }) => {
    const long = 'Electron Framework with a very long folder name that goes on and on.framework';
    await openPage(page, '/admin/backups', size, 'admin', [
        http.get(`${apiUrl}/backups/runs`, () => HttpResponse.json([...runs, failedRun])),
        http.get(`${apiUrl}/backups/tree`, () => HttpResponse.json([{ name: long, path: `/Applications/${long}`, isDirectory: true, hasChildren: false }]))
    ]);
    await expect(page.getByText('uksf-backup-20261026-025959.zip.enc')).toBeVisible();
    await expect(page.getByText(long, { exact: true })).toBeVisible();
    expect(await page.locator('.rt .rw').evaluateAll(rows => rows.flatMap(row => {
        const cells = [...row.children].map(cell => { const range = document.createRange(); range.selectNodeContents(cell); return { text: cell.textContent, box: range.getBoundingClientRect() }; });
        return cells.flatMap((one, index) => cells.slice(index + 1).filter(two => one.box.left < two.box.right - 1 && two.box.left < one.box.right - 1 && one.box.top < two.box.bottom - 3 && two.box.top < one.box.bottom - 3).map(two => `${one.text} covers ${two.text}`));
    }))).toEqual([]);
    expect(await pastTheEdge(page)).toEqual([]);
});

test('tablet mission rows show the whole scheduled mission pill', async ({ page }) => {
    await openPage(page, '/operations/missions', sizes[1]);
    await expect(page.getByText('kr_iron_wake_3')).toBeVisible();
    for (const name of ['kr_iron_wake_3', 'kr_grey_heron_1']) expect(await page.getByText(name, { exact: true }).evaluate(item => { const cell = item.closest('.tr > *')!; return cell.scrollWidth - cell.clientWidth; }), name).toBeLessThanOrEqual(1);
    expect(await page.locator('.mission-files-page .tr .lp').evaluateAll(cells => cells.filter(cell => cell.scrollWidth > cell.clientWidth + 1).map(cell => cell.textContent))).toEqual([]);
});

test('a deep phone ORBAT scrolls inside the page, not with it', async ({ page }) => {
    const deep = Array.from({ length: 9 }, (_, level) => level).reduceRight<object[]>((children, level) => [{ id: `u${level}`, name: `Unit at level ${level}`, members: [], children }], []);
    await openPage(page, '/units/orbat', sizes[0], 'admin', [http.get(`${apiUrl}/units/chart/combat`, () => HttpResponse.json(deep[0]))]);
    await expect(page.getByText('Unit at level 8')).toBeAttached();
    expect(await page.locator('#main').evaluate(main => main.scrollWidth - main.clientWidth)).toBe(0);
});

test('a member with no role shows only the rank on the phone roster', async ({ page }) => {
    await openPage(page, '/personnel/roster', sizes[0], 'admin', [http.get(`${apiUrl}/accounts/roster`, () => HttpResponse.json([{ id: 'a', name: 'Hale, Mary', nation: 'GBR', rank: 'Private', roleAssignment: null, unitAssignment: null }]))]);
    await expect(page.locator('.p1pn')).toHaveText('Hale, MaryPrivate');
});

test('the new request form stays beside the tablet navigation', async ({ page }) => {
    await openPage(page, '/command/requests', sizes[1]);
    await page.getByRole('button', { name: 'New request' }).first().click();
    expect(await outsideWindow(page, '[role=dialog]')).toEqual(inside);
});

test('the delete LOA question fits a phone', async ({ page }) => {
    await openPage(page, '/personnel/loas', sizes[0]);
    await page.getByRole('button', { name: 'Cpl.Whitlock.S' }).first().click();
    await page.getByRole('button', { name: 'Delete' }).first().click();
    expect(await outsideWindow(page, '[role=dialog]')).toEqual(inside);
    await expect(page.getByRole('button', { name: 'Delete LOA' })).toHaveCSS('padding-left', '16px');
    await expect(page.getByRole('button', { name: 'Delete LOA' })).toHaveCSS('border-top-left-radius', '8px');
});

test('the mission menu stays on a tablet screen', async ({ page }) => {
    await openPage(page, '/operations/campaigns/c-kestrel/operations/o-iron', sizes[1]);
    await page.locator('.nav button[aria-haspopup=menu]').last().click();
    expect(await outsideWindow(page, '[role=menu]')).toEqual(inside);
});

for (const [kind, path, item] of [['rank', '/command/ranks', 'Brigadier Brig'], ['role', '/command/roles', ''], ['training', '/command/training', ''], ['unit', '/command/units', '']] as const) {
    test(`Escape closes the delete question, then the ${kind}, and returns to the list on a phone`, async ({ page }) => {
        await openPage(page, path, sizes[0]);
        const row = item ? page.getByRole('button', { name: item }) : page.locator('#main button:has-text("chevron_right")').last();
        await row.click();
        await expect(page.getByRole('dialog')).toHaveCount(1);
        await page.getByRole('button', { name: `Delete ${kind}` }).click();
        await expect(page.getByRole('dialog')).toHaveCount(2);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(1);
        await expect(page.getByRole('button', { name: `Delete ${kind}` })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(row).toBeFocused();
    });
}

test('the delete question for a mission file fits a phone', async ({ page }) => {
    await openPage(page, '/operations/missions', sizes[0]);
    await page.getByRole('button', { name: /^Actions for/ }).first().click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    expect(await outsideWindow(page, '[role=dialog]')).toEqual(inside);
    await expect(dialog.getByRole('button', { name: 'Delete mission file' })).toHaveCSS('background-color', 'rgb(201, 74, 64)');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
});

for (const [width, grouped] of [[768, false], [640, false], [768, true], [640, true]] as const) {
    test(`the ${grouped ? 'grouped' : 'plain'} mission table header sticks below the toolbar at ${width}px`, async ({ page }) => {
        await openPage(page, '/operations/missions', [width, 500]);
        await expect(page.getByText('kr_iron_wake_3')).toBeVisible();
        if (grouped) {
            await page.getByRole('switch', { name: 'Group by map' }).click();
            await page.getByRole('button', { name: 'Open all' }).click();
        }
        const tallest = () => page.evaluate(() => {
            const headers = [...document.querySelectorAll('.mission-files-page .tr.th')];
            const header = headers.sort((a, b) => b.parentElement!.offsetHeight - a.parentElement!.offsetHeight)[0];
            const bar = Math.max(...[...document.querySelectorAll('.mtb > *')].map(item => item.getBoundingClientRect().bottom));
            return { gap: header.getBoundingClientRect().top - bar, panelTop: header.parentElement!.getBoundingClientRect().top - document.querySelector('#main')!.getBoundingClientRect().top };
        });
        const scroll = (await tallest()).panelTop;
        await page.locator('#main').evaluate((main, top) => main.scrollTo({ top }), scroll);
        await expect(page.locator('.mission-files-page.is-scrolled')).toBeVisible();
        await expect.poll(async () => (await tallest()).panelTop).toBeLessThan(40);
        await expect.poll(async () => (await tallest()).gap).toBeGreaterThanOrEqual(0);
        expect((await tallest()).gap).toBeLessThanOrEqual(16);
        await page.addStyleTag({ content: '.mission-files-page .mtb button { padding-inline: 90px !important; }' });
        await expect.poll(async () => (await tallest()).gap).toBeGreaterThanOrEqual(0);
        expect((await tallest()).gap).toBeLessThanOrEqual(16);
    });
}

test('deleting a training on a phone leaves the keyboard on the page', async ({ page }) => {
    await openPage(page, '/command/training', sizes[0], 'admin', [http.delete(`${apiUrl}/trainings/:id`, () => HttpResponse.json([]))]);
    await page.locator('#main button:has-text("chevron_right")').last().click();
    await page.getByRole('button', { name: 'Delete training' }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Delete training' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#main')).toBeFocused();
});
