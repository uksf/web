import { test, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import { mockApi, type Role } from '../mock-api';
import { now } from './fixtures';
import { opsData, opsHandlers, type OpsData } from './handlers';
import { boardPairs } from './pairs-list';

const folder = process.env.PAIRS_DIR ?? 'C:/Users/Tim/.agent-scratch/site-pairs/ops-missions';



function sideBySide(left: Buffer, right: Buffer): Buffer {
    const a = PNG.sync.read(left);
    const b = PNG.sync.read(right);
    const gap = 24;
    const out = new PNG({ width: a.width + gap + b.width, height: Math.max(a.height, b.height) });
    out.data.fill(255);
    PNG.bitblt(a, out, 0, 0, a.width, a.height, 0, 0);
    PNG.bitblt(b, out, 0, 0, b.width, b.height, a.width + gap, 0);
    return PNG.sync.write(out);
}

test.describe('ops-missions screenshot pairs', () => {
    test.skip(!process.env.OPS_PAIRS, 'Set OPS_PAIRS=1 to write the pair images');
    for (const pair of boardPairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot({ fullPage: true });
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.setFixedTime(now);
            await mockApi(page, { role: pair.role ?? 'admin', notifications: [], extra: opsHandlers(opsData(pair.data)) });
            await page.route('https://aar.uk-sf.co.uk/**', async route => route.fulfill({ contentType: 'text/html', body: await readFile('public/fixtures/ocap.html', 'utf8') }));
            await page.goto(pair.path);
            await page.locator('#main').waitFor();
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page);
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
            await page.waitForTimeout(300);
            const after = await page.screenshot({ fullPage: pair.full ?? true });
            await context.close();
            await mkdir(folder, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
