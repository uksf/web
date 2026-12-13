import { test } from '@playwright/test';
import { PNG } from 'pngjs';
import { allHomeBoards } from '../src/home-boards';
import { renderPage } from './render';

function pixelCount(expected: PNG, actual: PNG) {
    if (expected.width !== actual.width || expected.height !== actual.height) return -1;
    let pixels = 0;
    for (let i = 0; i < expected.data.length; i += 4) {
        if (expected.data[i] !== actual.data[i] || expected.data[i + 1] !== actual.data[i + 1] || expected.data[i + 2] !== actual.data[i + 2]) pixels++;
    }
    return pixels;
}

test('classify home boards', async ({ browser }) => {
    for (const board of allHomeBoards) {
        const live = await renderPage(browser, `/home/${board.id}`, board.width, board.height, false);
        const regen = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
        const livePng = PNG.sync.read(await live.page.screenshot({ animations: 'disabled' }));
        const regenPng = PNG.sync.read(await regen.page.screenshot({ animations: 'disabled' }));
        const livePixels = pixelCount(livePng, regenPng);
        await live.context.close();
        await regen.page.addStyleTag({ content: '.btn.sm,.btn.q.sm,.qb.sm,.nca,.vp .btn.sm{height:32px!important}' });
        const forced = PNG.sync.read(await regen.page.screenshot({ animations: 'disabled' }));
        await regen.context.close();
        let originalPixels: number | null = null;
        if (board.id !== 'Home-1920-Home') {
            const original = await renderPage(browser, `/design/originals/screens/${board.file}`, board.width, board.height);
            const originalPng = PNG.sync.read(await original.page.screenshot({ animations: 'disabled' }));
            originalPixels = pixelCount(originalPng, forced);
            await original.context.close();
        }
        console.log(board.id, 'live', livePixels, 'beyond-8b', originalPixels);
    }
});
