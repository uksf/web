import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from './render';

const matches = [
    ['home', '.vh'], ['header', '.vh-h'], ['side-nav', '.vh-n'],
    ['hero', '.hero'], ['sidebar', '.side'],
] as const;

async function styles(page: Page, selector: string) {
    return page.locator(selector).evaluate(element => {
        const computed = getComputedStyle(element);
        return Object.fromEntries(Array.from(computed, property => [property, computed.getPropertyValue(property)]));
    });
}

test('Home-1 pixels and computed styles match the board', async ({ browser }, info) => {
    const board = await renderPage(browser, '/design/originals/screens/Home-1-Home.dc.html', 1440, 1388);
    const app = await renderPage(browser, '/', 1440, 1388, false);
    const expected = PNG.sync.read(await board.page.screenshot({ animations: 'disabled' }));
    const actual = PNG.sync.read(await app.page.screenshot({ animations: 'disabled' }));
    expect([actual.width, actual.height]).toEqual([expected.width, expected.height]);
    const diff = new PNG({ width: expected.width, height: expected.height });
    let pixels = 0;
    for (let i = 0; i < expected.data.length; i += 4) {
        const different = expected.data[i] !== actual.data[i] || expected.data[i + 1] !== actual.data[i + 1] || expected.data[i + 2] !== actual.data[i + 2] || expected.data[i + 3] !== actual.data[i + 3];
        if (different) pixels++;
        diff.data[i] = different ? 255 : expected.data[i] / 4;
        diff.data[i + 1] = different ? 0 : expected.data[i + 1] / 4;
        diff.data[i + 2] = different ? 0 : expected.data[i + 2] / 4;
        diff.data[i + 3] = 255;
    }
    if (pixels) await writeFile(info.outputPath('home-diff.png'), PNG.sync.write(diff));
    const differences: string[] = [];
    for (const [name, selector] of matches) {
        const expectedStyle = await styles(board.page, selector);
        const actualStyle = await styles(app.page, `[data-testid="${name}"]`);
        for (const property of Object.keys(expectedStyle)) {
            if (expectedStyle[property] !== actualStyle[property]) differences.push(`${name} ${property}: board=${expectedStyle[property]} app=${actualStyle[property]}`);
        }
    }
    await board.context.close();
    await app.context.close();
    console.log(`Home-1: ${pixels} differing pixels; ${differences.length} computed-style mismatches`);
    if (differences.length) await writeFile(info.outputPath('home-styles.txt'), differences.join('\n'));
    expect.soft(pixels, `diff: ${info.outputPath('home-diff.png')}`).toBe(0);
    expect(differences, 'computed-style mismatches').toEqual([]);
});
