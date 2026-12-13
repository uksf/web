import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { sections } from './manifest';
import { applyPicks } from './picks';
import { pixelCount } from './gate-utils';
import { renderPage } from './render';

for (const section of sections) {
    test(`${section.id} immutable original raster repeatability`, async ({ browser }) => {
        test.setTimeout(900_000);
        const results: { id: string; original: number; corrected: number }[] = [];
        for (const board of section.boards) {
            if (!board.original) continue;
            const left = await renderPage(browser, `/design/originals/screens/${board.original}`, board.width, board.height);
            const right = await renderPage(browser, `/design/originals/screens/${board.original}`, board.width, board.height);
            try {
                const screenshot = async (page: typeof left.page) => PNG.sync.read(await page.screenshot({ animations: 'disabled' }));
                const original = pixelCount(await screenshot(left.page), await screenshot(right.page));
                await applyPicks(left.page, board.picks);
                await applyPicks(right.page, board.picks);
                const corrected = pixelCount(await screenshot(left.page), await screenshot(right.page));
                console.log(`${board.id}: original repeat pixels ${original}, corrected repeat pixels ${corrected}`);
                results.push({ id: board.id, original, corrected });
            } finally { await left.context.close(); await right.context.close(); }
        }
        expect(results.filter(result => result.original !== 0 || result.corrected !== 0)).toEqual([]);
    });
}
