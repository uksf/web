import { expect, test, type Locator } from '@playwright/test';
import { openApplication } from './application/fixtures';
import { mockInfo } from './info/info-mock';
import { mockModpack } from './modpack/mock-modpack';
import { mockApi } from './mock-api';
import { openServers } from './ops-servers/setup';
import { recruiterOptions } from './recruit-units/rec-mock';

async function panelGaps(panel: Locator) {
    await expect(panel.locator('.rvt').first()).toBeVisible();
    return panel.evaluate(element => {
        const box = (selector: string) => element.querySelector(selector)?.getBoundingClientRect();
        const heading = box('h3')!, facts = box('.rvf'), rows = [...element.querySelectorAll('.rvt')].map(row => row.getBoundingClientRect());
        const between = (above: DOMRect, below: DOMRect) => Math.round(below.top - above.bottom);
        return {
            heading: between(heading, facts ?? rows[0]),
            facts: facts ? between(facts, rows[0]) : null,
            rows: rows.slice(1).map((row, index) => between(rows[index], row))
        };
    });
}

for (const width of [1440, 375]) {
    test(`the Candidate and Experience panels keep 14px between their blocks at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, recruiterOptions().mock);
        await page.goto('/recruitment/tom');
        expect(await panelGaps(page.getByTestId('candidate')), 'Candidate').toEqual({ heading: 14, facts: 14, rows: [] });
        expect(await panelGaps(page.getByTestId('experience')), 'Experience').toEqual({ heading: 14, facts: null, rows: [0, 0] });
    });

    test(`the accepted application panels keep 14px between their blocks at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openApplication(page, 'accepted');
        const panel = (name: string) => page.locator('.rvp').filter({ has: page.getByRole('heading', { name, exact: true }) });
        expect(await panelGaps(panel('Your details')), 'Your details').toEqual({ heading: 14, facts: 14, rows: [] });
        expect(await panelGaps(panel('Experience')), 'Experience').toEqual({ heading: 14, facts: null, rows: [0, 0] });
    });

    test(`kanban cards are separate rounded cards 8px apart at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockInfo(page, 'member');
        await page.goto('/information/boards/unit-tasks');
        await expect(page.locator('.kb').first().locator('.kc')).toHaveCount(2);
        const cards = await page.locator('.kb').first().evaluate(element => {
            const [first, second] = [...element.querySelectorAll('.kc')];
            const style = getComputedStyle(first);
            return { gap: Math.round(second.getBoundingClientRect().top - first.getBoundingClientRect().bottom), radius: style.borderTopLeftRadius, top: style.borderTopWidth, bottom: style.borderBottomWidth };
        });
        expect(cards).toEqual({ gap: 8, radius: '6px', top: '1px', bottom: '1px' });
    });

    test(`the server launch controls are not styled as a list row at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openServers(page, 'admin', {}, '/operations/servers?server=server-quaternary');
        const mission = page.getByRole('combobox', { name: 'Mission' });
        await expect(mission).toBeVisible();
        expect(await mission.evaluate(element => getComputedStyle(element.parentElement!).borderBottomWidth)).toBe('0px');
    });
}

for (const [name, path, rows] of [['build step', '/modpack/builds-dev?build=build-963', '.mbs > .lrow'], ['build log step', '/modpack/builds-dev?build=build-963&log=true', '.lgs > .lrow'], ['release', '/modpack/releases', '.sc10 > .lrow']]) {
    test(`${name} rows touch at 1440px`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await mockModpack(page, 'member');
        await page.goto(path);
        await expect(page.locator(rows).first()).toBeVisible();
        const gaps = await page.locator(rows).evaluateAll(items => items.slice(1).map((item, index) => Math.round(item.getBoundingClientRect().top - items[index].getBoundingClientRect().bottom)));
        expect(gaps.length).toBeGreaterThan(1);
        expect(gaps, `${name} gaps`).toEqual(gaps.map(() => 0));
    });
}

for (const [path, width, height, top, title] of [['/information', 1440, 900, 32, 32], ['/recruitment', 1440, 900, 32, 32], ['/information', 375, 812, 14, 28], ['/recruitment', 375, 812, 14, 32], ['/personnel/roster', 1440, 900, 18, 24]] as const) {
    test(`${path} keeps its own top padding and title size at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await mockApi(page, recruiterOptions().mock);
        await page.goto(path);
        const heading = page.getByRole('heading', { level: 1 });
        await expect(heading).toBeVisible();
        expect(await heading.evaluate(element => ({ top: getComputedStyle(document.querySelector('#main')!).paddingTop, title: getComputedStyle(element).fontSize }))).toEqual({ top: `${top}px`, title: `${title}px` });
    });
}

for (const width of [1440, 375]) {
    test(`Profile keeps 18px between its blocks at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, recruiterOptions().mock);
        await page.goto('/profile');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await page.locator('#main').evaluate(element => getComputedStyle(element).rowGap)).toBe('18px');
    });
}
