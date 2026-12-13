import { test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { allHomeBoards } from '../src/home-boards';
import { renderPage } from './render';

function pixelCount(expected: PNG, actual: PNG) {
    if (expected.width !== actual.width || expected.height !== actual.height) return -1;
    let pixels = 0;
    for (let i = 0; i < expected.data.length; i += 4) {
        if (expected.data[i] !== actual.data[i] || expected.data[i + 1] !== actual.data[i + 1] || expected.data[i + 2] !== actual.data[i + 2] || expected.data[i + 3] !== actual.data[i + 3]) pixels++;
    }
    return pixels;
}

test('count home board differences', async ({ browser }) => {
    const rows = [];
    for (const board of allHomeBoards) {
        try {
            const live = await renderPage(browser, `/home/${board.id}`, board.width, board.height, false);
            const regen = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
            const livePng = PNG.sync.read(await live.page.screenshot({ animations: 'disabled' }));
            const regenPng = PNG.sync.read(await regen.page.screenshot({ animations: 'disabled' }));
            const livePixels = pixelCount(livePng, regenPng);
            await live.context.close();
            await regen.context.close();
            let originalPixels: number | null = null;
            if (board.id !== 'Home-1920-Home') {
                const original = await renderPage(browser, `/design/originals/screens/${board.file}`, board.width, board.height);
                const originalPng = PNG.sync.read(await original.page.screenshot({ animations: 'disabled' }));
                originalPixels = pixelCount(originalPng, regenPng);
                await original.context.close();
            }
            rows.push({ id: board.id, livePixels, originalPixels });
            console.log(board.id, 'live', livePixels, 'original', originalPixels);
        } catch (error) {
            const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
            rows.push({ id: board.id, error: message });
            console.log(board.id, 'ERROR', message);
        }
    }
    await mkdir('design/reports', { recursive: true });
    await writeFile('design/reports/counts.json', JSON.stringify(rows, null, 2));
});
