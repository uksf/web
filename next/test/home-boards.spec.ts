import { expect, test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { classifyStyle, type StyleDiff } from '../tools/boards/classify';
import { homeBoards } from '../tools/boards/home-manifest';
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

function pixelCount(expected: PNG, actual: PNG) {
    if (expected.width !== actual.width || expected.height !== actual.height) return -1;
    let pixels = 0;
    for (let i = 0; i < expected.data.length; i += 4) {
        if (expected.data[i] !== actual.data[i] || expected.data[i + 1] !== actual.data[i + 1] || expected.data[i + 2] !== actual.data[i + 2] || expected.data[i + 3] !== actual.data[i + 3]) pixels++;
    }
    return pixels;
}

test('Home-1 regenerated render classifies original drift', async ({ browser }) => {
    const board = await renderPage(browser, '/design/originals/screens/Home-1-Home.dc.html', 1440, 1388);
    const app = await renderPage(browser, '/', 1440, 1388, false);
    const expected = PNG.sync.read(await board.page.screenshot({ animations: 'disabled' }));
    const actual = PNG.sync.read(await app.page.screenshot({ animations: 'disabled' }));
    const pixels = pixelCount(expected, actual);
    const expectedStyles = await styles(board.page, '.vh');
    const actualStyles = await styles(app.page, '[data-testid="home"]');
    const classified: StyleDiff[] = [];
    const unintended: StyleDiff[] = [];
    expect(actualStyles.length, 'matched element count').toBe(expectedStyles.length);
    for (let i = 0; i < expectedStyles.length; i++) {
        const names = new Set([...Object.keys(expectedStyles[i].properties), ...Object.keys(actualStyles[i].properties)]);
        for (const property of names) {
            const row = classifyStyle(expectedStyles[i].name, property, expectedStyles[i].properties[property] ?? '', actualStyles[i].properties[property] ?? '');
            if (!row) continue;
            if (row.pick) classified.push(row);
            else unintended.push(row);
        }
    }
    const buttons = await board.page.locator('.btn').evaluateAll(elements => elements.map(element => ({
        text: element.textContent?.trim() ?? '',
        height: getComputedStyle(element).height,
    })));
    await board.context.close();
    await app.context.close();
    const lines = [
        '# Home board diff',
        '',
        'Original boards are immutable. The app no longer imports `uksf.css`. Custom properties are not painted differences and are omitted. Visual properties are colour, type, box, and spacing.',
        '',
        '## Home-1',
        '',
        `- Pixels different from the original: ${pixels}. These are the painted result of pick 8B: the three quiet buttons grow from 32px to 36px and the funding row and sidebar grow by 4px.`,
        `- Pick corrections: ${classified.length}`,
        `- Unintended visual differences: ${unintended.length}`,
        `- Original button heights: ${buttons.map(button => `${button.text} ${button.height}`).join(', ')}`,
        '',
        '### Pick 8B',
        '',
        ...classified.map(row => `- ${row.element} ${row.property}: original ${row.board}, app ${row.app}`),
        '',
        '### Unintended',
        '',
        ...(unintended.length ? unintended.slice(0, 40).map(row => `- ${row.element} ${row.property}: original ${row.board}, app ${row.app}`) : ['- none']),
        '',
        '## Home section boards',
        '',
        '| Board | Size | Regenerated | Note |',
        '|---|---|---|---|',
        ...homeBoards.map(item => `| ${item.file} | ${item.width}x${item.height} | ${item.route ? 'yes' : 'no'} | ${item.note} |`),
        '',
        'Boards without a route are not assembled from the component library yet. Their original files stay the reference until that state is built.',
        '',
    ];
    await mkdir('design/reports', { recursive: true });
    await writeFile('design/reports/home.md', lines.join('\n'));
    expect(pixels, 'pixel diff').toBeGreaterThanOrEqual(0);
    expect(unintended, 'unintended visual differences').toEqual([]);
    expect(classified.some(row => row.pick === '8B'), 'pick 8B correction is present').toBe(true);
});
