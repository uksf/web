import { expect, test, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { renderPage } from './render';

function pixelCount(expected: PNG, actual: PNG) {
    if (expected.width !== actual.width || expected.height !== actual.height) return -1;
    let pixels = 0;
    for (let i = 0; i < expected.data.length; i += 4) {
        if (expected.data[i] !== actual.data[i] || expected.data[i + 1] !== actual.data[i + 1] || expected.data[i + 2] !== actual.data[i + 2] || expected.data[i + 3] !== actual.data[i + 3]) pixels++;
    }
    return pixels;
}

async function styleNames(page: Page, selector: string) {
    return page.locator(selector).evaluate(root => {
        const nodes = [root, ...root.querySelectorAll('*')];
        return nodes.slice(0, 8).map(element => `${element.tagName.toLowerCase()}.${element.getAttribute('class') || ''}`);
    });
}

test('regenerated Home-1 matches the live page twice', async ({ browser }) => {
    const counts: number[] = [];
    for (const run of [1, 2]) {
        const live = await renderPage(browser, '/', 1440, 1388, false);
        const board = await renderPage(browser, '/design/regenerated/screens/Home-1-Home.dc.html', 1440, 1388);
        const livePng = PNG.sync.read(await live.page.screenshot({ animations: 'disabled' }));
        const boardPng = PNG.sync.read(await board.page.screenshot({ animations: 'disabled' }));
        const pixels = pixelCount(livePng, boardPng);
        counts.push(pixels);
        if (pixels !== 0) {
            const liveTree = await styleNames(live.page, '[data-testid="home"]');
            const boardTree = await styleNames(board.page, '[data-testid="home"]');
            console.log(run, 'pixels', pixels, 'live', liveTree, 'board', boardTree);
        }
        await live.context.close();
        await board.context.close();
    }
    expect(counts).toEqual([0, 0]);
});
