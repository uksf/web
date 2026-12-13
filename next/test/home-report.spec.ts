import { test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { allHomeBoards } from '../src/home-boards';
import { classifyStyle, type StyleDiff } from '../tools/boards/classify';
import { renderPage } from './render';

function pixelCount(expected: PNG, actual: PNG) {
    if (expected.width !== actual.width || expected.height !== actual.height) return -1;
    let pixels = 0;
    for (let i = 0; i < expected.data.length; i += 4) {
        if (expected.data[i] !== actual.data[i] || expected.data[i + 1] !== actual.data[i + 1] || expected.data[i + 2] !== actual.data[i + 2]) pixels++;
    }
    return pixels;
}

function overlay(original: PNG, regen: PNG) {
    const width = original.width + regen.width;
    const height = Math.max(original.height, regen.height);
    const image = new PNG({ width, height });
    PNG.bitblt(original, image, 0, 0, original.width, original.height, 0, 0);
    PNG.bitblt(regen, image, 0, 0, regen.width, regen.height, original.width, 0);
    for (let y = 0; y < Math.min(original.height, regen.height); y++) {
        for (let x = 0; x < Math.min(original.width, regen.width); x++) {
            const left = (y * original.width + x) * 4;
            const right = (y * regen.width + x) * 4;
            if (original.data[left] === regen.data[right] && original.data[left + 1] === regen.data[right + 1] && original.data[left + 2] === regen.data[right + 2]) continue;
            const at = (y * width + original.width + x) * 4;
            image.data[at] = 255;
            image.data[at + 1] = Math.round(image.data[at + 1] * 0.35);
            image.data[at + 2] = Math.round(image.data[at + 2] * 0.35);
        }
    }
    return image;
}

async function styles(page: import('@playwright/test').Page) {
    return page.locator('.vh, .vp').first().evaluate(root => [root, ...root.querySelectorAll('*')].map(element => {
        const computed = getComputedStyle(element);
        const path: string[] = [];
        for (let node: Element | null = element; node && node !== root.parentElement; node = node.parentElement) {
            const siblings = node.parentElement ? [...node.parentElement.children].filter(child => child.tagName === node!.tagName && child.getAttribute('class') === node!.getAttribute('class')) : [node];
            path.unshift(`${node.tagName.toLowerCase()}.${node.getAttribute('class') || ''}[${siblings.indexOf(node)}]`);
        }
        return {
            path: path.join('/'),
            name: `${element.tagName.toLowerCase()}.${element.getAttribute('class') || ''}`,
            properties: {
                color: computed.color,
                'background-color': computed.backgroundColor,
                'font-size': computed.fontSize,
                'font-family': computed.fontFamily,
                'font-weight': computed.fontWeight,
                height: computed.height,
                padding: computed.padding,
                gap: computed.gap,
                display: computed.display,
            },
        };
    }));
}

test('home report at the real button height', async ({ browser }) => {
    test.setTimeout(900_000);
    await mkdir('design/reports/img', { recursive: true });
    const rows = [];
    for (const board of allHomeBoards) {
        const livePixels: number[] = [];
        for (const run of [1, 2]) {
            const live = await renderPage(browser, `/home/${board.id}`, board.width, board.height, false);
            const regen = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
            livePixels.push(pixelCount(PNG.sync.read(await live.page.screenshot({ animations: 'disabled' })), PNG.sync.read(await regen.page.screenshot({ animations: 'disabled' }))));
            if (run === 1 && board.id === 'Mobile-22-Phone-Home-signed-out') {
                const title = await live.page.locator('h1').textContent();
                if (title !== 'Join UKSF') throw new Error(`guest title ${title}`);
            }
            await live.context.close();
            await regen.context.close();
        }
        let originalPixels: number | null = null;
        const picks: StyleDiff[] = [];
        const unintended: StyleDiff[] = [];
        if (board.id !== 'Home-1920-Home') {
            const original = await renderPage(browser, `/design/originals/screens/${board.file}`, board.width, board.height);
            const regen = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
            const originalPng = PNG.sync.read(await original.page.screenshot({ animations: 'disabled' }));
            const regenPng = PNG.sync.read(await regen.page.screenshot({ animations: 'disabled' }));
            originalPixels = pixelCount(originalPng, regenPng);
            if (originalPixels > 0) await writeFile(`design/reports/img/${board.id}.png`, PNG.sync.write(overlay(originalPng, regenPng)));
            const left = await styles(original.page);
            const right = new Map((await styles(regen.page)).map(item => [item.path, item]));
            for (const item of left) {
                const match = right.get(item.path);
                if (!match) continue;
                for (const property of Object.keys(item.properties) as (keyof typeof item.properties)[]) {
                    const row = classifyStyle(item.name, property, item.properties[property], match.properties[property]);
                    if (!row) continue;
                    if (row.pick) picks.push(row);
                    else unintended.push(row);
                }
            }
            const buttonHeights = async (page: typeof original.page) => page.locator('.btn').evaluateAll(elements => elements.map(element => getComputedStyle(element).height));
            const originalButtons = await buttonHeights(original.page);
            const regenButtons = await buttonHeights(regen.page);
            for (let i = 0; i < Math.min(originalButtons.length, regenButtons.length); i++) {
                if (originalButtons[i] === '32px' && regenButtons[i] === '36px') picks.push({ element: '.btn', property: 'height', board: '32px', app: '36px', pick: '8B' });
            }
            await original.context.close();
            await regen.context.close();
        }
        const kind = board.id === 'Home-1920-Home' ? 'new' : originalPixels === 0 ? 'identical' : unintended.length ? 'unintended' : picks.length ? 'pick-only' : 'unexplained';
        rows.push({ id: board.id, livePixels, originalPixels, kind, picks: picks.length, unintended: unintended.slice(0, 12) });
        console.log(board.id, 'live', livePixels.join(','), 'original', originalPixels, kind, 'unintended', unintended.length);
    }
    await writeFile('design/reports/counts.json', JSON.stringify(rows, null, 2));
    const identical = rows.filter(row => row.kind === 'identical').length;
    const pickOnly = rows.filter(row => row.kind === 'pick-only').length;
    const bad = rows.filter(row => row.kind === 'unintended' || row.kind === 'unexplained').length;
    const body = rows.map(row => `<tr><td>${row.id}</td><td>${row.livePixels.join(', ')}</td><td>${row.originalPixels ?? 'new'}</td><td>${row.kind}</td><td>${row.picks}</td><td>${row.unintended.map(item => `${item.element} ${item.property} ${item.board} -&gt; ${item.app}`).join('<br>')}</td><td>${row.originalPixels ? `<img src="img/${row.id}.png" alt="">` : ''}</td></tr>`).join('');
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Home boards</title><style>body{font:14px sans-serif;background:#111;color:#eee}img{max-width:100%;height:auto}td{vertical-align:top;padding:8px;border-top:1px solid #333}</style></head><body><h1>Home boards</h1><p>Compared at the real 36px button height, not a forced 32px reset. A pick-only board has original pixels from pick 8B (32px buttons become 36px, and the content below shifts by that 4px). Identical ${identical}. Pick-only ${pickOnly}. Unintended or unexplained ${bad}. Live pixels are two consecutive runs.</p><table><tr><th>Board</th><th>Live pixels</th><th>Original pixels</th><th>Class</th><th>Pick rows</th><th>Unintended styles</th><th>Original | regenerated, changed pixels in red</th></tr>${body}</table></body></html>`;
    await writeFile('design/reports/home.html', html);
});
