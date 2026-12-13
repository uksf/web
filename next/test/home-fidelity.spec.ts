import { expect, test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';
import { allHomeBoards } from '../src/home-boards';
import { applyPick8B, compareElements, correspondences, diffImage, elements, pixelCount } from './home-gate-utils';
import { renderPage } from './render';

const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

test('Home generator fidelity', async ({ browser }) => {
    test.setTimeout(900_000);
    const failures: string[] = [];
    for (const board of allHomeBoards) {
        try {
            const live = await renderPage(browser, `/home/${board.id}`, board.width, board.height, false);
            try {
                const regen = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
                try {
                    const livePng = PNG.sync.read(await live.page.screenshot({ animations: 'disabled' }));
                    const regenPng = PNG.sync.read(await regen.page.screenshot({ animations: 'disabled' }));
                    const pixels = pixelCount(livePng, regenPng);
                    const differences = compareElements(await elements(live.page, true), await elements(regen.page, true), false);
                    console.log(`${board.id}: generator pixels ${pixels}, style mismatches ${differences.length}`);
                    if (pixels || differences.length) failures.push(`${board.id}: ${pixels} pixels; ${differences.join('; ')}`);
                } finally { await regen.context.close(); }
            } finally { await live.context.close(); }
        } catch (error) { failures.push(`${board.id}: render error ${String(error)}`); }
    }
    expect(failures, 'generator fidelity failures').toEqual([]);
});

test('Home design fidelity and report', async ({ browser }) => {
    test.setTimeout(900_000);
    const failures: string[] = [];
    const rows: string[] = [];
    const imagesByHash = new Map<string, string>();
    const image = (buffer: Buffer) => {
        const hash = createHash('sha256').update(buffer).digest('hex');
        imagesByHash.set(hash, buffer.toString('base64'));
        return hash;
    };
    for (const board of allHomeBoards) {
        let livePixels = -1, styleDiffs: string[] = [], residual = -1, designDiffs: string[] = [], originalPixels = -1, pickCount = 0;
        let images = '', renderError = '';
        try {
            const live = await renderPage(browser, `/home/${board.id}`, board.width, board.height, false);
            const regen = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
            try {
                const livePng = PNG.sync.read(await live.page.screenshot({ animations: 'disabled' }));
                const regenBuffer = await regen.page.screenshot({ animations: 'disabled' });
                const regenPng = PNG.sync.read(regenBuffer);
                livePixels = pixelCount(livePng, regenPng);
                styleDiffs = compareElements(await elements(live.page, true), await elements(regen.page, true), false);
                if (board.id === 'Home-1920-Home') {
                    images = `<figure><figcaption>New, needs owner review</figcaption><img data-image="${image(regenBuffer)}"></figure>`;
                } else {
                    const original = await renderPage(browser, `/design/originals/screens/${board.file}`, board.width, board.height);
                    try {
                        const originalBuffer = await original.page.screenshot({ animations: 'disabled' });
                        const originalPng = PNG.sync.read(originalBuffer);
                        originalPixels = pixelCount(originalPng, regenPng);
                        pickCount = await applyPick8B(original.page);
                        const expectedBuffer = await original.page.screenshot({ animations: 'disabled' });
                        const expectedPng = PNG.sync.read(expectedBuffer);
                        residual = pixelCount(expectedPng, regenPng);
                        const mapping = correspondences[board.id] ?? [];
                        designDiffs = compareElements(await elements(original.page, false, mapping.map(pair => pair.original)), await elements(regen.page, false, mapping.map(pair => pair.live)), true, mapping);
                        const displayedExpected = pixelCount(originalPng, expectedPng) === 0 ? originalBuffer : expectedBuffer;
                        const displayedRegen = residual === 0 ? displayedExpected : regenBuffer;
                        const displayedDiff = residual === 0 ? displayedExpected : diffImage(expectedPng, regenPng);
                        images = [['Original', originalBuffer], ['Expected: pick 8B', displayedExpected], ['Regenerated', displayedRegen], ['Residual diff', displayedDiff]].map(([label, data]) => `<figure><figcaption>${label}</figcaption><img data-image="${image(data as Buffer)}"></figure>`).join('');
                    } finally { await original.context.close(); }
                }
            } finally { await live.context.close(); await regen.context.close(); }
        } catch (error) { renderError = String(error); failures.push(`${board.id}: render error ${renderError}`); }
        const unmatched = designDiffs.filter(diff => diff.includes('unmatched element')).length;
        const kind = renderError ? 'render error' : board.id === 'Home-1920-Home' ? 'new, needs owner review' : residual !== 0 || designDiffs.length ? 'residual' : originalPixels === 0 ? 'identical' : 'pick-only';
        const summary = `${board.id}: live pixels ${livePixels}, style mismatches ${styleDiffs.length}, design residual pixels ${residual < 0 ? 'n/a' : residual}, unmatched elements ${unmatched}, design style mismatches ${designDiffs.length}, ${kind}`;
        console.log(summary);
        if (livePixels !== 0 || styleDiffs.length || (board.id !== 'Home-1920-Home' && (residual !== 0 || designDiffs.length))) failures.push(`${summary}\n${[...styleDiffs, ...designDiffs].slice(0, 30).join('\n')}`);
        rows.push(`<section><h2>${escape(summary)}</h2><p>8B corrected controls: ${pickCount}; original pixels: ${originalPixels < 0 ? 'n/a' : originalPixels}</p><div>${images}</div><pre>${escape([renderError, ...styleDiffs, ...designDiffs].filter(Boolean).join('\n'))}</pre></section>`);
    }
    await writeFile('design/reports/home.html', `<!doctype html><html lang="en"><meta charset="utf-8"><title>Home fidelity</title><style>body{font:14px sans-serif;background:#111;color:#eee}section{border-top:1px solid #555}section>div{display:flex;gap:8px}figure{margin:0;flex:1;min-width:0}img{width:100%}pre{white-space:pre-wrap}</style><h1>Home fidelity</h1><p>Expected renders correct only pick 8B. Residual differences are not approved.</p>${rows.join('')}<script>const images=${JSON.stringify(Object.fromEntries(imagesByHash))};document.querySelectorAll('[data-image]').forEach(img=>img.src='data:image/png;base64,'+images[img.dataset.image]);</script></html>`);
    expect(failures, 'fidelity failures').toEqual([]);
});

test('unrelated four-pixel growth and half-pixel sidebar movement fail', async ({ page }) => {
    await page.setContent('<main class="vh"><div class="panel" style="height:32px"></div><aside class="side"></aside></main>');
    const expected = await elements(page, false);
    await page.locator('.panel').evaluate(node => (node as HTMLElement).style.height = '36px');
    expect(compareElements(expected, await elements(page, false), true).some(diff => diff.includes('height'))).toBe(true);
    await page.locator('.panel').evaluate(node => (node as HTMLElement).style.height = '32px');
    await page.locator('.side').evaluate(node => (node as HTMLElement).style.marginTop = '-0.5px');
    expect(compareElements(expected, await elements(page, false), true).some(diff => diff.includes('margin-top'))).toBe(true);
});
