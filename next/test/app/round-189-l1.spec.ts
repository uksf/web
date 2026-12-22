import { expect, test, type Page } from '@playwright/test';
import { adminApi, route } from './admin/admin-mocks';
import { auditRows, paged } from './admin/log-fixtures';
import { variableItems } from './admin/page-fixtures';
import { mockCommand } from './command-org/command-mock';
import { mockApi } from './mock-api';
import { mockModpack } from './modpack/mock-modpack';
import { personnelMocks } from './personnel/personnel-mocks';

const brass = 'rgb(224, 194, 122)';

async function guide(page: Page) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
}

async function audit(page: Page) {
    await adminApi(page, recorder => [route(recorder, 'get', '/logging/audit', paged(auditRows, 1482))]);
    await page.goto('/admin/audit');
}

test('desktop guide shots on steps 1, 5 and 7 share the step and are not cropped', async ({ page }) => {
    await guide(page);
    for (const step of [1, 5, 7]) {
        while (!(await page.getByTestId('guide-step').textContent())?.includes(`Step ${step} of 9`)) await page.getByRole('button', { name: 'Next' }).click();
        const shot = await page.evaluate(() => {
            const body = document.querySelector('.guide-step-body')?.getBoundingClientRect();
            const shots = [...document.querySelectorAll('.guide-step .shot')].map(item => {
                const image = item.querySelector('img');
                return { height: item.getBoundingClientRect().height, fit: image ? getComputedStyle(image).objectFit : '' };
            });
            const nav = document.querySelector('.guide-nav')?.getBoundingClientRect();
            return { shots, body: body?.height ?? 0, navBottom: nav?.bottom ?? 0, view: window.innerHeight, scrolled: document.documentElement.scrollHeight > document.documentElement.clientHeight + 1 };
        });
        expect(shot.shots.length, `step ${step} shots`).toBeGreaterThan(0);
        expect(Math.min(...shot.shots.map(item => item.height)), `step ${step} shot height`).toBeGreaterThan(160);
        expect(shot.shots.every(item => item.fit === 'contain'), `step ${step} crops with ${shot.shots.map(item => item.fit).join(',')}`).toBe(true);
        expect(shot.navBottom, `step ${step} controls`).toBeLessThanOrEqual(shot.view + 1);
        expect(shot.scrolled, `step ${step} scrolls the page`).toBe(false);
        await expect(page.getByRole('button', { name: 'Previous' })).toBeInViewport();
        await expect(page.getByRole('button', { name: 'Next' })).toBeInViewport();
    }
});

test('the desktop guide index selects steps 1, 5 and 7', async ({ page }) => {
    await guide(page);
    const index = page.getByRole('navigation', { name: 'Guide steps' });
    await expect(index).toBeVisible({ timeout: 2000 });
    const cases = [[1, 'Install Arma3Sync', 'Set up Arma3Sync'], [5, 'Check the repository', 'Download the mods'], [7, 'Create the modset', 'Set up ACRE']] as const;
    for (const [step, title, nextTitle] of cases) {
        await index.getByRole('button', { name: title, exact: true }).click();
        const current = page.getByTestId('guide-step');
        await expect(current).toContainText(`Step ${step} of 9`);
        await expect(current.getByRole('region')).toHaveCount(1);
        await expect(index.getByRole('button', { name: title, exact: true })).toHaveClass(/on/);
        if (step > 1) {
            await page.getByRole('button', { name: 'Previous' }).click();
            await expect(current).toContainText(`Step ${step - 1} of 9`);
            await page.getByRole('button', { name: 'Next' }).click();
            await expect(current).toContainText(`Step ${step} of 9`);
        }
        await page.getByRole('button', { name: 'Next' }).click();
        await expect(current).toContainText(nextTitle);
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.getByRole('combobox', { name: 'Guide step' })).toBeVisible();
    await expect(index).toHaveCount(0);
});

test('admin tabs fade only the edge that still hides content', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await audit(page);
    const fade = (el: Element) => {
        const mask = getComputedStyle(el).maskImage;
        return { mask, left: /rgba\(0,\s*0,\s*0,\s*0\)\s*0%/.test(mask), right: /rgba\(0,\s*0,\s*0,\s*0\)\s*100%/.test(mask), max: el.scrollWidth - el.clientWidth };
    };
    for (const width of [1440, 1000, 800, 640]) {
        await page.setViewportSize({ width, height: 900 });
        const nav = page.getByRole('navigation', { name: 'Admin' });
        await nav.evaluate(el => { el.scrollLeft = 0; el.dispatchEvent(new Event('scroll')); });
        const start = await nav.evaluate(fade);
        await nav.evaluate(el => { el.scrollLeft = el.scrollWidth; el.dispatchEvent(new Event('scroll')); });
        const end = await nav.evaluate(fade);
        if (width === 1440) {
            expect(start.max, '1440 overflow').toBeLessThanOrEqual(1);
            expect(start.right, `1440 fades the right: ${start.mask}`).toBe(false);
            expect(start.left, `1440 fades the left: ${start.mask}`).toBe(false);
        } else {
            expect(start.max, `${width} does not overflow`).toBeGreaterThan(1);
            expect(start.right, `${width} start hides the right fade: ${start.mask}`).toBe(true);
            expect(start.left, `${width} start fades the left: ${start.mask}`).toBe(false);
            expect(end.right, `${width} end still fades Resources: ${end.mask}`).toBe(false);
        }
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator('.phr')).toHaveCount(0);
    expect(await page.getByRole('navigation', { name: 'Admin' }).evaluate(el => getComputedStyle(el).maskImage)).toBe('none');
});

test('personnel phone titles share one height and tab position on Discharges, Roster and LOAs', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockApi(page, { role: 'admin', extra: personnelMocks().handlers });
    for (const path of ['/personnel/discharges', '/personnel/roster', '/personnel/loas']) {
        await page.goto(path);
        const heading = page.getByRole('heading', { level: 1, name: 'Personnel' });
        await expect(heading, path).toBeVisible();
        const box = await heading.evaluate(title => {
            const block = title.closest('.p1head, .ph') ?? title;
            return { height: block.getBoundingClientRect().height, tabs: document.querySelector('.pers .p1tabs')?.getBoundingClientRect().y ?? 0, block: block.className };
        });
        expect(box.height, `${path} ${box.block} title is ${box.height}px`).toBeCloseTo(27.6, 0);
        expect(box.tabs, `${path} tabs start at ${box.tabs}`).toBeCloseTo(115.6, 0);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/personnel/discharges');
    await expect(page.locator('.phr h1')).toHaveText('Personnel');
    await expect(page.locator('.phr nav')).toBeVisible();
});

test('desktop Variables, Members, Releases and Dev builds share an 8px inset with no gap between rows', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const measure = () => {
        const list = document.querySelector('[data-measure]');
        const panel = list?.closest('.pn') ?? list;
        if (!list || !panel) return { error: 'list missing' };
        const rows = [...list.querySelectorAll('a, button.mBi, button')].filter(item => item.getBoundingClientRect().height > 0 && !item.closest('.add10'));
        const first = rows[0].getBoundingClientRect();
        const second = rows[1].getBoundingClientRect();
        const panelBox = panel.getBoundingClientRect();
        const border = parseFloat(getComputedStyle(panel).borderLeftWidth) || 0;
        return { padding: getComputedStyle(list).paddingLeft, gap: Math.round(second.top - first.bottom), inset: Math.round(first.left - panelBox.left), expected: Math.round(border + 8), divider: getComputedStyle(rows[1]).borderTopWidth };
    };
    const lists: Record<string, { padding: string; gap: number; inset: number; expected: number; divider: string } | { error: string }> = {};
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems)]);
    await page.goto('/admin/variables');
    await page.locator('.gl.list-rows').evaluate(el => el.setAttribute('data-measure', ''));
    lists.Variables = await page.evaluate(measure);
    await mockCommand(page);
    await page.goto('/command/members');
    await page.locator('.m6t.list-rows').evaluate(el => el.setAttribute('data-measure', ''));
    lists.Members = await page.evaluate(measure);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/command/members');
    await expect(page.getByTestId('member-row').first()).toBeVisible();
    await expect(page.locator('.mFp .m6t')).toHaveCSS('padding-top', '8px');
    await expect(page.locator('.mFp .m6t')).toHaveCSS('padding-left', '8px');
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/releases');
    await page.locator('.mrv .list-rows').evaluate(el => el.setAttribute('data-measure', ''));
    lists.Releases = await page.evaluate(measure);
    await page.goto('/modpack/builds-dev');
    await page.locator('.mbv .list-rows').evaluate(el => el.setAttribute('data-measure', ''));
    lists['Dev builds'] = await page.evaluate(measure);
    for (const name of ['Variables', 'Members', 'Releases', 'Dev builds']) expect(lists[name], name).toEqual({ padding: '8px', gap: 0, inset: 9, expected: 9, divider: '0px' });
});

async function tabTo(page: Page, selector: string) {
    await page.locator('#main').click({ position: { x: 4, y: 4 } });
    for (let step = 0; step < 40; step += 1) {
        if (await page.evaluate(sel => document.activeElement?.matches(sel) ?? false, selector)) return;
        await page.keyboard.press('Tab');
    }
    throw new Error(`Tab did not reach ${selector}`);
}

async function ring(page: Page, selector: string) {
    await tabTo(page, selector);
    await expect(page.locator(':focus')).toHaveCSS('outline-width', '2px');
    await expect(page.locator(':focus')).toHaveCSS('outline-color', brass);
    return page.evaluate(sel => {
        const el = document.activeElement;
        if (!el?.matches(sel)) return { error: `focused ${el?.tagName}.${el?.className}` };
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const width = parseFloat(style.outlineWidth);
        const offset = parseFloat(style.outlineOffset);
        const out = Math.max(0, offset + width);
        const panel = el.closest('.pn, .list-rows');
        const clip = panel?.getBoundingClientRect();
        return {
            color: style.outlineColor, width: style.outlineWidth,
            inside: !!clip && clip.top <= rect.top - out + 0.5 && clip.left <= rect.left - out + 0.5 && clip.right >= rect.right + out - 0.5 && clip.bottom >= rect.bottom + out - 0.5
        };
    }, selector);
}

test('list row focus is brass and visible on Variables, Audit, Discharges, Members, Releases and Dev builds', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await adminApi(page, recorder => [route(recorder, 'get', '/variables', variableItems), route(recorder, 'get', '/logging/audit', paged(auditRows, 1482))]);
    await page.goto('/admin/variables');
    const found: Record<string, unknown> = {};
    found.Variables = await ring(page, '.gl.list-rows button');
    await page.goto('/admin/audit');
    found.Audit = await ring(page, '.lt.list-rows button.lr');
    await mockApi(page, { role: 'admin', extra: personnelMocks().handlers });
    await page.goto('/personnel/discharges');
    found.Discharges = await ring(page, '.p1dl button.p1dr');
    await mockCommand(page);
    await page.goto('/command/members');
    found.Members = await ring(page, '.m6t button.mBi');
    await mockModpack(page, 'member');
    await page.goto('/modpack/releases');
    found.Releases = await ring(page, '.mrv .list-rows a');
    await page.goto('/modpack/builds-dev');
    found['Dev builds'] = await ring(page, '.mbv .list-rows a');
    for (const name of ['Variables', 'Audit', 'Discharges', 'Members', 'Releases', 'Dev builds']) expect(found[name], name).toEqual({ color: brass, width: '2px', inside: true });
});
