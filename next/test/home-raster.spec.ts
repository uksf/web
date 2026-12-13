import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { homeBoards } from '../src/home-boards';
import { applyPick8B, pixelCount } from './home-gate-utils';
import { renderPage } from './render';

test('immutable original raster repeatability', async ({ browser }) => {
    test.setTimeout(120_000);
    const results: { id: string; original: number; corrected: number }[] = [];
    for (const id of ['Home-6-Impersonating', 'Home-13-Stop-viewing', 'W-Home-1-Home-fix']) {
        const board = homeBoards.find(item => item.id === id)!;
        const left = await renderPage(browser, `/design/originals/screens/${board.file}`, board.width, board.height);
        const right = await renderPage(browser, `/design/originals/screens/${board.file}`, board.width, board.height);
        try {
            const screenshot = async (page: typeof left.page) => PNG.sync.read(await page.screenshot({ animations: 'disabled' }));
            const original = pixelCount(await screenshot(left.page), await screenshot(right.page));
            await applyPick8B(left.page);
            await applyPick8B(right.page);
            const corrected = pixelCount(await screenshot(left.page), await screenshot(right.page));
            console.log(`${id}: original repeat pixels ${original}, corrected repeat pixels ${corrected}`);
            results.push({ id, original, corrected });
        } finally { await left.context.close(); await right.context.close(); }
    }
    expect(results.filter(result => result.original !== 0 || result.corrected !== 0)).toEqual([]);
});
