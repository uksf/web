import { expect, test, type Page } from '@playwright/test';
import { mockCommand } from './command-org/command-mock';
import { mockApi } from './mock-api';
import { opsHandlers, opsData, type Sent } from './ops-missions/handlers';
import { openServers } from './ops-servers/setup';

async function boxes(page: Page) {
    const header = await page.getByTestId('header').boundingBox();
    const side = await page.getByTestId('side-nav').boundingBox();
    const tabs = await page.getByTestId('tab-bar').boundingBox();
    return {
        header: header && { x: Math.round(header.x), y: Math.round(header.y), w: Math.round(header.width), h: Math.round(header.height) },
        side: side && { x: Math.round(side.x), y: Math.round(side.y), w: Math.round(side.width), h: Math.round(side.height) },
        tabs: tabs && { x: Math.round(tabs.x), y: Math.round(tabs.y), w: Math.round(tabs.width), h: Math.round(tabs.height) }
    };
}

async function scrollMain(page: Page, distance: number) {
    await page.locator('#main').hover();
    await page.mouse.wheel(0, distance);
}

test('desktop header and sidebar stay put while the content area scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    const sent: Sent[] = [];
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData(), sent) });
    await page.goto('/operations/missions?view=archived');
    await expect(page.getByTestId('file-row').first()).toBeVisible();
    const before = await boxes(page);
    const width = await page.locator('#main').evaluate(element => element.clientWidth);
    await scrollMain(page, 500);
    await expect.poll(() => page.evaluate(() => document.getElementById('main')?.scrollTop ?? 0)).toBeGreaterThan(40);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await boxes(page)).toEqual(before);
    expect(await page.locator('#main').evaluate(element => element.clientWidth)).toBe(width);
    await expect(page.locator('#main')).toHaveCSS('scrollbar-gutter', 'stable');
    await expect(page.locator('#main')).toHaveCSS('overflow-y', 'auto');
});

test('the content width does not change when the scrollbar appears', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect(page.getByTestId('home')).toBeVisible();
    const measured = await page.evaluate(() => {
        const main = document.getElementById('main');
        if (!main) return { error: 'missing #main' };
        const before = main.clientWidth;
        const pad = document.createElement('div');
        pad.style.height = '4000px';
        main.appendChild(pad);
        return { before, after: main.clientWidth, overflowed: main.scrollHeight > main.clientHeight + 1, windowStill: document.documentElement.scrollHeight <= document.documentElement.clientHeight + 1 };
    });
    expect(measured.overflowed, JSON.stringify(measured)).toBe(true);
    expect(measured.windowStill, JSON.stringify(measured)).toBe(true);
    expect(measured.after, JSON.stringify(measured)).toBe(measured.before);
});

test('tablet chrome stays put and the content gutter stays stable', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await mockApi(page, { role: 'admin' });
    await page.goto('/admin/variables');
    await expect(page.getByTestId('header')).toBeVisible();
    const before = await boxes(page);
    await page.evaluate(() => {
        const main = document.getElementById('main');
        const pad = document.createElement('div');
        pad.style.height = '3000px';
        main?.appendChild(pad);
        main?.scrollTo(0, 400);
    });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.evaluate(() => document.getElementById('main')?.scrollTop ?? 0)).toBe(400);
    expect(await boxes(page)).toEqual(before);
    await expect(page.locator('#main')).toHaveCSS('scrollbar-gutter', 'stable');
});

test('phone header and tab bar stay put and the page scrollbar is hidden', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect(page.getByTestId('tab-bar')).toBeVisible();
    const before = await boxes(page);
    await page.evaluate(() => {
        const main = document.getElementById('main');
        const pad = document.createElement('div');
        pad.style.height = '3000px';
        main?.appendChild(pad);
        main?.scrollTo(0, 300);
    });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.evaluate(() => document.getElementById('main')?.scrollTop ?? 0)).toBe(300);
    expect(await boxes(page)).toEqual(before);
    await expect(page.locator('#main')).toHaveCSS('scrollbar-width', 'none');
});

test('a contained training list scrolls to its end without moving the page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await mockCommand(page);
    await page.goto('/command/training');
    const list = page.locator('.pn.kt.scroll');
    await expect(list).toBeVisible();
    await expect(list).toHaveCSS('overflow-y', 'auto');
    await expect(list).toHaveCSS('overscroll-behavior-y', 'contain');
    await expect(list).toHaveCSS('scrollbar-gutter', 'stable');
    const before = await page.evaluate(() => document.getElementById('main')?.scrollTop ?? 0);
    await list.evaluate(element => { element.scrollTop = element.scrollHeight; });
    expect(await list.evaluate(element => element.scrollTop), 'training list did not scroll inside itself').toBeGreaterThan(0);
    expect(await page.evaluate(() => document.getElementById('main')?.scrollTop ?? 0)).toBe(before);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('phone training stays in the page scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockCommand(page);
    await page.goto('/command/training');
    const list = page.locator('.pn.r7l');
    await expect(list).toBeVisible();
    const overflow = await list.evaluate(element => getComputedStyle(element).overflowY);
    expect(overflow, `phone training overflow-y ${overflow}`).not.toBe('auto');
    expect(overflow).not.toBe('scroll');
});

test('the phone server log scrolls inside itself and the page stays put', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const lines = Array.from({ length: 80 }, (_, index) => `INFO: tick ${index}`);
    const { hubs } = await openServers(page, 'admin', {}, '/operations/servers?log=server-main');
    await expect.poll(async () => {
        hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', lines, 0, true);
        return page.getByTestId('log-lines').locator('div i').count();
    }).toBeGreaterThan(10);
    const log = page.getByTestId('log-lines');
    await expect(log).toHaveCSS('overflow-y', 'auto');
    await expect(log).toHaveCSS('overscroll-behavior-y', 'contain');
    await expect(log).toHaveCSS('scrollbar-gutter', 'stable');
    const before = await page.evaluate(() => document.getElementById('main')?.scrollTop ?? 0);
    await log.evaluate(element => { element.scrollTop = element.scrollHeight; });
    expect(await log.evaluate(element => element.scrollTop), 'server log did not scroll inside itself').toBeGreaterThan(0);
    expect(await page.evaluate(() => document.getElementById('main')?.scrollTop ?? 0)).toBe(before);
});
