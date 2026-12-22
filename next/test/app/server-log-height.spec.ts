import { expect, test, type Locator, type Page } from '@playwright/test';
import { openServers } from './ops-servers/setup';

const openedLine = 120;
const words = (count: number) => 'reload weapon '.repeat(count).trim();

async function openLog(page: Page, text: string) {
    const lines = Array.from({ length: 600 }, (_, index) => index + 1 === openedLine ? `INFO: chosen ${text}` : `INFO: tick ${index + 1}`);
    const { hubs } = await openServers(page, 'admin', {}, `/operations/servers?log=server-main&line=${openedLine}`);
    const log = page.getByTestId('log-lines');
    await expect.poll(async () => {
        hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', lines, 0, true);
        return log.locator('.lrow.op').count();
    }).toBe(1);
    await expect(log.locator('.lrow.op')).toContainText('chosen');
    return log;
}

const settle = (page: Page) => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const metrics = (log: Locator) => log.evaluate(element => ({ top: element.scrollTop, height: element.scrollHeight }));

async function scrollTo(page: Page, log: Locator, top: number) {
    await log.evaluate((element, value) => { element.scrollTop = value; }, top);
    await settle(page);
    await settle(page);
}

async function blanks(log: Locator) {
    return log.evaluate(element => {
        element.scrollIntoView({ block: 'end' });
        const box = element.getBoundingClientRect();
        const found: (number | string)[] = [];
        if (box.top < 0 || box.bottom > window.innerHeight) found.push(`log spans ${box.top} to ${box.bottom} in a ${window.innerHeight}px viewport`);
        for (let y = box.top + 12; y < box.bottom - 20; y += 16) {
            const hits = document.elementsFromPoint(box.left + box.width / 2, y);
            if (!hits.some(hit => hit.closest('.lrow, .tapm'))) found.push(Math.round(y - box.top));
        }
        return found;
    });
}

const topRowIsOpened = (log: Locator) => log.evaluate(element => {
    const box = element.getBoundingClientRect();
    return document.elementsFromPoint(box.left + box.width / 2, box.top + 20).some(hit => hit.closest('.lrow.op'));
});

for (const [width, height] of [[1440, 900], [375, 812]]) {
    test(`an opened log line keeps its height in the scroll range when it is 100 rows away at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const log = await openLog(page, words(80));
        const grown = (await log.locator('.lrow.op').boundingBox())!.height - 32;
        expect(grown).toBeGreaterThan(32);
        const start = await metrics(log);
        for (const direction of [1, -1]) {
            const target = start.top + direction * 100 * 32;
            await scrollTo(page, log, target);
            await expect(log.locator('.lrow.op')).toHaveCount(0);
            expect(await metrics(log), `scrolled by ${direction * 100} rows`).toEqual({ top: target, height: start.height });
            await scrollTo(page, log, start.top);
            await expect(log.locator('.lrow.op')).toHaveCount(1);
            expect(await metrics(log), `returned from ${direction * 100} rows`).toEqual(start);
        }
        await log.locator('.lrow.op').getByText('chosen').click();
        await settle(page);
        expect((await metrics(log)).height, 'a closed line gives its extra height back').toBeLessThanOrEqual(start.height - grown);
    });

    test(`an opened log line taller than 960px stays on screen while scrolling through it and leaves no blank rows at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const log = await openLog(page, words(width === 375 ? 500 : 1900));
        const opened = (await log.locator('.lrow.op').boundingBox())!.height;
        expect(opened).toBeGreaterThan(1500);
        const first = (openedLine - 1) * 32;
        for (const top of [first - 200, first + 600, first + opened - 300, first + opened + 100, first + opened + 960]) {
            await scrollTo(page, log, top);
            expect(await blanks(log), `blank offsets at scroll ${top}`).toEqual([]);
            const inside = top > first && top < first + opened;
            expect(await topRowIsOpened(log), `opened line at the top at scroll ${top}`).toBe(inside);
        }
    });
}

test('opening a different log line replaces the kept height', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const log = await openLog(page, words(80));
    const before = await metrics(log);
    await scrollTo(page, log, before.top + 100 * 32);
    await log.getByText(`tick ${openedLine + 105}`, { exact: false }).click();
    await settle(page);
    const menu = (await log.locator('.tapm').boundingBox())!.height;
    const row = (await log.locator('.lrow.op').boundingBox())!.height;
    const padding = await log.evaluate(element => parseFloat(getComputedStyle(element).paddingTop) + parseFloat(getComputedStyle(element).paddingBottom));
    expect((await metrics(log)).height).toBe(Math.round(599 * 32 + padding + menu + row));
});
