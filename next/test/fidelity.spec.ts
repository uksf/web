import { expect, test } from '@playwright/test';
import { rename, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';
import { sections } from './manifest';
import { applyPicks, picks } from './picks';
import { compareElements, designDifferences, diffImage, differingPixels, elements, formControlClipBoxes, formControlGlyphClipPixel, formControlGlyphClips, glyphClipPixelCount, pixelCount } from './gate-utils';
import { renderPage } from './render';
import { acceptedClass, classesForBoard, type DifferencePixel, type DifferenceClass, type DifferenceScope } from './accepted-differences';
import { acceptedScopes } from './accepted-scopes';
import { captureBoardPosition } from './capture-steps';

const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

async function fadeBoxesFor(page: import('@playwright/test').Page) {
    return page.locator('.p1tabs .tfd').evaluateAll(nodes => nodes.map(node => { const box = node.getBoundingClientRect(); return { left: box.left, top: box.top, right: box.right, bottom: box.bottom }; }));
}

for (const section of sections) {
for (const board of section.boards) for (const id of board.picks) {
    if (!Object.hasOwn(picks, id)) throw new Error(`${board.id}: unknown pick ${id}`);
}
test(`${section.id} generator fidelity`, async ({ browser }) => {
    test.setTimeout(900_000);
    const failures: string[] = [];
    for (const board of section.boards) {
        try {
            const live = await renderPage(browser, board.route, board.width, board.height, false);
            try {
                const regen = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
                await captureBoardPosition(live.page, board.id);
                await captureBoardPosition(regen.page, board.id);
                try {
                    const livePng = PNG.sync.read(await live.page.screenshot({ animations: 'disabled' }));
                    const regenPng = PNG.sync.read(await regen.page.screenshot({ animations: 'disabled' }));
                    const pixels = pixelCount(livePng, regenPng);
                    const differences = compareElements(await elements(live.page, true, [], board.root), await elements(regen.page, true, [], board.root), false);
                    console.log(`${board.id}: generator pixels ${pixels}, style mismatches ${differences.length}`);
                    const fade = classesForBoard(board.id).includes('tab-fade') && differences.length === 0 && pixels > 0 && acceptedClass(board.id, differingPixels(livePng, regenPng), [], await fadeBoxesFor(regen.page)) === 'tab-fade';
                    if ((pixels && !fade) || differences.length) failures.push(`${board.id}: ${pixels} pixels; ${differences.join('; ')}`);
                } finally { await regen.context.close(); }
            } finally { await live.context.close(); }
        } catch (error) { failures.push(`${board.id}: render error ${String(error)}`); }
    }
    expect(failures, 'generator fidelity failures').toEqual([]);
});

test(`${section.id} design fidelity and report`, async ({ browser }) => {
    test.setTimeout(2_700_000);
    const failures: string[] = [];
    const rows: string[] = [];
    const imagesByHash = new Map<string, string>();
    const image = (buffer: Buffer) => {
        const hash = createHash('sha256').update(buffer).digest('hex');
        imagesByHash.set(hash, buffer.toString('base64'));
        return hash;
    };
    for (const board of section.boards) {
        let livePixels = -1, styleDiffs: string[] = [], residual = -1, designDiffs: string[] = [], originalPixels = -1, glyphNote = '', glyphClipPixels = 0;
        let pickCounts: Record<string, number> = {};
        let residualPixels: DifferencePixel[] = [];
        let fadeBoxes: { left: number; top: number; right: number; bottom: number }[] = [];
        let scopes: Partial<Record<DifferenceClass, DifferenceScope>> = {};
        let images = '', renderError = '', liveFade = false;
        try {
            const live = await renderPage(browser, board.route, board.width, board.height, false);
            const regen = await renderPage(browser, `/design/regenerated/screens/${board.file}`, board.width, board.height);
            await captureBoardPosition(live.page, board.id);
            await captureBoardPosition(regen.page, board.id);
            try {
                const liveBuffer = await live.page.screenshot({ animations: 'disabled' });
                const livePng = PNG.sync.read(liveBuffer);
                const regenBuffer = await regen.page.screenshot({ animations: 'disabled' });
                const regenPng = PNG.sync.read(regenBuffer);
                livePixels = pixelCount(livePng, regenPng);
                styleDiffs = compareElements(await elements(live.page, true, [], board.root), await elements(regen.page, true, [], board.root), false);
                if (livePixels > 0 && styleDiffs.length === 0 && classesForBoard(board.id).includes('tab-fade')) liveFade = acceptedClass(board.id, differingPixels(livePng, regenPng), [], await fadeBoxesFor(regen.page)) === 'tab-fade';
                if (board.original === null) {
                    images = `<figure><figcaption>New, needs owner review</figcaption><img data-image="${image(regenBuffer)}"></figure>`;
                } else {
                    const original = await renderPage(browser, `/design/originals/screens/${board.original}`, board.width, board.height);
                    try {
                        const originalBuffer = await original.page.screenshot({ animations: 'disabled' });
                        const originalPng = PNG.sync.read(originalBuffer);
                        originalPixels = pixelCount(originalPng, regenPng);
                        pickCounts = await applyPicks(original.page, board.picks);
                        const expectedBuffer = await original.page.screenshot({ animations: 'disabled' });
                        const expectedPng = PNG.sync.read(expectedBuffer);
                        const glyphClips = board.formControlGlyphClip ?? [];
                        residual = glyphClipPixelCount(expectedPng, regenPng, glyphClips, await formControlClipBoxes(regen.page, glyphClips));
                        residualPixels = residual > 0 || board.glyphClips?.length ? differingPixels(expectedPng, regenPng) : [];
                        if (classesForBoard(board.id).includes('tab-fade')) fadeBoxes = await fadeBoxesFor(regen.page);
                        const design = await designDifferences(original.page, regen.page, board, residualPixels);
                        designDiffs.push(...design.diffs);
                        scopes = await acceptedScopes(original.page, regen.page, board.root, classesForBoard(board.id), board.id);
                        if (design.clipped) { glyphNote = 'formControl glyph clip'; residual = 0; }
                        glyphClipPixels = pixelCount(expectedPng, regenPng) - residual;
                        const displayedExpected = pixelCount(originalPng, expectedPng) === 0 ? originalBuffer : expectedBuffer;
                        images = [['Original', originalBuffer], [`Expected: ${board.picks.join(', ') || 'no picks'}`, displayedExpected], ['Live', liveBuffer], ['Regenerated', regenBuffer], ['Residual diff', diffImage(expectedPng, regenPng)]].map(([label, data]) => `<figure><figcaption>${label}</figcaption><img data-image="${image(data as Buffer)}"></figure>`).join('');
                    } finally { await original.context.close(); }
                }
            } finally { await live.context.close(); await regen.context.close(); }
        } catch (error) { renderError = String(error); failures.push(`${board.id}: render error ${renderError}`); }
        const unmatched = designDiffs.filter(diff => diff.includes('unmatched element')).length;
        const kind = renderError ? 'render error' : board.original === null ? 'new, needs owner review' : residual !== 0 || designDiffs.length ? 'residual' : glyphNote ? `${glyphNote}${originalPixels === 0 ? '' : ', pick-only'}` : originalPixels === 0 ? 'identical' : 'pick-only';
        const accepted = residual === residualPixels.length ? acceptedClass(board.id, residualPixels, designDiffs, fadeBoxes, scopes) : undefined;
        const summary = `${board.id}: live pixels ${livePixels}, style mismatches ${styleDiffs.length}, design residual pixels ${residual < 0 ? 'n/a' : residual}, approved formControl glyph clip pixels ${glyphClipPixels}, unmatched elements ${unmatched}, design style mismatches ${designDiffs.length}, ${kind}${accepted ? `, accepted ${accepted}` : ''}`;
        console.log(summary);
        if ((livePixels !== 0 && !liveFade) || styleDiffs.length || (board.original !== null && (residual !== 0 || designDiffs.length) && !accepted)) failures.push(`${summary}\n${[...styleDiffs, ...designDiffs].slice(0, 30).join('\n')}`);
        rows.push(`<section><h2>${escape(summary)}</h2><p>Pick corrections: ${escape(JSON.stringify(pickCounts))}; original pixels: ${originalPixels < 0 ? 'n/a' : originalPixels}</p><div>${images}</div><pre>${escape([renderError, ...styleDiffs, ...designDiffs].filter(Boolean).join('\n'))}</pre></section>`);
    }
    const unfinishedReport = `design/reports/${section.id}-unfinished-${process.pid}.html`;
    await writeFile(unfinishedReport, `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escape(section.id)} fidelity</title><style>body{font:14px sans-serif;background:#111;color:#eee}section{border-top:1px solid #555}section>div{display:flex;gap:8px}figure{margin:0;flex:1;min-width:0}img{width:100%}pre{white-space:pre-wrap}</style><h1>${escape(section.id)} fidelity</h1><p>Expected renders apply only the named picks. Each residual is reported with its accepted class when applicable.</p>${rows.join('')}<script>const images=${JSON.stringify(Object.fromEntries(imagesByHash))};document.querySelectorAll('[data-image]').forEach(img=>img.src='data:image/png;base64,'+images[img.dataset.image]);</script></html>`);
    await rename(unfinishedReport, `design/reports/${section.id}.html`);
    expect(failures, 'fidelity failures').toEqual([]);
});
}

test('formControl glyph clip rejects unlisted and distant pixels', async ({ page }) => {
    await page.setContent('<input style="position:absolute;left:10px;top:10px;width:100px;height:40px;padding:0 10px;border:0;font:16px/20px sans-serif">');
    const clips = await formControlGlyphClips(page, [{ selector: 'input', x: 19, y: 30 }, { selector: 'input', x: 15, y: 30 }]);
    expect(formControlGlyphClipPixel(19, 30, clips)).toBe(true);
    expect(formControlGlyphClipPixel(18, 30, clips)).toBe(false);
    expect(formControlGlyphClipPixel(15, 30, clips)).toBe(false);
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
