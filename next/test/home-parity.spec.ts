import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from './render';

async function styles(page: Page, selector: string) {
    return page.locator(selector).evaluate(root => [root, ...root.querySelectorAll('*')].map(element => {
        const computed = getComputedStyle(element);
        const path: number[] = [];
        for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
            path.unshift(Array.prototype.indexOf.call(node.parentElement!.children, node));
        }
        return {
            name: `${path.join('/')} ${element.tagName.toLowerCase()}.${element.getAttribute('class') || ''}`,
            properties: Object.fromEntries(Array.from(computed, property => [property, computed.getPropertyValue(property)])),
        };
    }));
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
    const expectedStyles = await styles(board.page, '.vh');
    const actualStyles = await styles(app.page, '[data-testid="home"]');
    expect(actualStyles.length, 'matched element count').toBe(expectedStyles.length);
    for (let i = 0; i < expectedStyles.length; i++) {
        const expectedElement = expectedStyles[i];
        const actualElement = actualStyles[i];
        if (expectedElement.name.trim() !== actualElement.name.trim()) differences.push(`element ${i}: board=${expectedElement.name} app=${actualElement.name}`);
        for (const property of new Set([...Object.keys(expectedElement.properties), ...Object.keys(actualElement.properties)])) {
            if (expectedElement.properties[property] !== actualElement.properties[property]) differences.push(`${i} ${expectedElement.name} ${property}: board=${expectedElement.properties[property]} app=${actualElement.properties[property]}`);
        }
    }
    await board.context.close();
    await app.context.close();
    console.log(`Home-1: ${pixels} differing pixels; ${differences.length} computed-style mismatches`);
    if (differences.length) await writeFile(info.outputPath('home-styles.txt'), differences.join('\n'));
    expect.soft(pixels, `diff: ${info.outputPath('home-diff.png')}`).toBe(0);
    expect(differences, 'computed-style mismatches').toEqual([]);
});
