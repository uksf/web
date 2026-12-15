import { expect, test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import { mockApi, type MockOptions } from '../mock-api';
import { type RecOptions, recruiterOptions } from './rec-mock';
import { unitsApi } from './units-fixtures';

const folder = process.env.PAIRS_DIR;
const now = new Date('2026-12-09T12:00:00Z');

type Pair = { board: string; width: number; height: number; path: string; rec?: RecOptions; act?: (page: Page) => Promise<void> };

const reject = async (page: Page) => { await page.getByRole('button', { name: 'Reject' }).click(); await page.getByRole('dialog').waitFor(); };

const pairs: Pair[] = [
    { board: 'Rec-1-Recruitment', width: 1440, height: 1400, path: '/recruitment', rec: { lead: true } },
    { board: 'Rec-6-Recruitment-SR1', width: 1440, height: 1400, path: '/recruitment', rec: {}, act: async page => { await expect(page.getByTestId('activity').getByRole('switch', { name: 'SqnLdr.Hartley.J takes applications' })).toBeVisible(); } },
    { board: 'Rec-2-No-active', width: 1440, height: 1200, path: '/recruitment', rec: { lead: true, active: [] } },
    { board: 'Rec-3-Application-submitted', width: 1440, height: 900, path: '/recruitment/tom', rec: { lead: true } },
    { board: 'Rec-4-Application-accepted', width: 1440, height: 900, path: '/recruitment/zach', rec: { lead: true } },
    { board: 'Rec-5-Application-rejected', width: 1440, height: 900, path: '/recruitment/leo', rec: { lead: true } },
    { board: 'Rec-7-Reject-confirm', width: 1440, height: 900, path: '/recruitment/tom', rec: { lead: true }, act: reject },
    { board: 'Mobile-72-Phone-Recruitment', width: 375, height: 1150, path: '/recruitment', rec: { lead: true } },
    { board: 'Mobile-73-Phone-Recruitment-SR1', width: 375, height: 1150, path: '/recruitment', rec: {} },
    { board: 'Mobile-74-Phone-Application', width: 375, height: 1340, path: '/recruitment/tom', rec: { lead: true } },
    { board: 'Units-1-ORBAT', width: 1900, height: 1200, path: '/units/orbat' },
    { board: 'Units-2-Secondary', width: 1440, height: 820, path: '/units/orbat', act: async page => page.getByRole('link', { name: 'Secondary ORBAT' }).click() },
    { board: 'Units-3-Auxiliary', width: 1440, height: 960, path: '/units/orbat', act: async page => page.getByRole('link', { name: 'Auxiliary ORBAT' }).click() },
    { board: 'Units-4-Unit', width: 1440, height: 900, path: '/units/orbat', act: async page => page.getByRole('link', { name: /^Air Troop/ }).click() },
    { board: 'Mobile-30-Phone-ORBAT', width: 375, height: 2000, path: '/units/orbat' },
    { board: 'Mobile-31-Phone-Unit', width: 375, height: 812, path: '/units/orbat', act: async page => page.getByRole('link', { name: /^Air Troop/ }).click() }
];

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

test.describe('recruit-units screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.setFixedTime(now);
            const options: MockOptions = pair.rec ? recruiterOptions(pair.rec).mock : { role: 'member', extra: unitsApi() };
            await mockApi(page, options);
            await page.goto(pair.path);
            await page.locator('#main').waitFor();
            await page.waitForLoadState('networkidle');
            if (pair.act) await pair.act(page);
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
            const after = await page.screenshot();
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
