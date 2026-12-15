import { test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import { mockApi } from '../mock-api';
import { personnelMocks } from './personnel-mocks';

const folder = process.env.PAIRS_DIR;
const nco = { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['NCO'] };

type Pair = { board: string; width: number; height: number; path: string; at?: string; claims?: Record<string, unknown>; act?: (page: Page) => Promise<void> };

const dates = async (page: Page, mode: string) => { await page.getByRole('combobox', { name: 'Dates' }).click(); await page.getByRole('option', { name: mode }).click(); };
const selectDate = async (page: Page) => { await dates(page, 'Select date'); await page.getByLabel('Select date').fill('2026-11-12'); };
const newLoa = (reason: string, start: string, end: string) => async (page: Page) => {
    await page.getByRole('button', { name: 'New LOA' }).click();
    const dialog = page.getByRole('dialog', { name: 'New LOA' });
    if (reason) await dialog.getByLabel('Reason').fill(reason);
    if (start) await dialog.getByLabel('Start date').fill(start);
    if (end) await dialog.getByLabel('End date (inclusive)').fill(end);
};
const openRow = (name: RegExp) => async (page: Page) => { await page.getByRole('button', { name }).click(); };
const halfTerm = 'Away with family for half term, back for training on Wed 04 Nov.';

const pairs: Pair[] = [
    { board: 'Pers-1-Roster', width: 1440, height: 1720, path: '/personnel/roster' },
    { board: 'Pers-2-LOAs', width: 1440, height: 1140, path: '/personnel/loas' },
    { board: 'Pers-3-LOA-detail', width: 1440, height: 1260, path: '/personnel/loas', act: openRow(/Cpl\.Whitlock\.S/) },
    { board: 'Pers-4-Discharges', width: 1440, height: 940, path: '/personnel/discharges' },
    { board: 'Pers-5-Discharge-detail', width: 1440, height: 1260, path: '/personnel/discharges', act: openRow(/Ruben\.P/) },
    { board: 'Pers-7-Reinstate-request', width: 1440, height: 940, path: '/personnel/discharges', claims: nco, act: async page => { await openRow(/Ruben\.P/)(page); await page.getByRole('button', { name: 'Request reinstate' }).click(); await page.getByRole('dialog').getByRole('textbox').fill('Back from university and has time for Saturday ops again.'); } },
    { board: 'Pers-8-Reinstate-requested', width: 1440, height: 940, path: '/personnel/discharges', claims: nco, act: async page => { await openRow(/Ruben\.P/)(page); await page.getByRole('button', { name: 'Request reinstate' }).click(); await page.getByRole('dialog').getByRole('textbox').fill('Back from university and has time for Saturday ops again.'); await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click(); await page.getByRole('dialog').waitFor({ state: 'detached' }); } },
    { board: 'Pers-9-LOAs-no-matches', width: 1440, height: 900, path: '/personnel/loas?filter=Zimmerman' },
    { board: 'Pers-10-LOAs-next-op', width: 1440, height: 1280, path: '/personnel/loas', act: page => dates(page, 'Next op') },
    { board: 'Pers-11-LOAs-next-training', width: 1440, height: 1280, path: '/personnel/loas', act: page => dates(page, 'Next training') },
    { board: 'Pers-12-LOAs-date', width: 1440, height: 1280, path: '/personnel/loas', act: selectDate },
    { board: 'Pers-13-New-LOA-filled', width: 1440, height: 900, path: '/personnel/loas', act: newLoa(halfTerm, '30/10/2026', '01/11/2026') },
    { board: 'Pers-14-New-LOA-late', width: 1440, height: 900, path: '/personnel/loas', at: '2026-10-28T13:00:00Z', act: newLoa('Called in to work tonight.', '28/10/2026', '28/10/2026') },
    { board: 'Pers-15-New-LOA-invalid', width: 1440, height: 900, path: '/personnel/loas', act: newLoa(halfTerm, '30/10/2026', '29/10/2026') },
    { board: 'Mobile-19-Phone-Roster', width: 375, height: 2960, path: '/personnel/roster' },
    { board: 'Mobile-20-Phone-LOAs', width: 375, height: 1260, path: '/personnel/loas' },
    { board: 'Mobile-32-Phone-Discharges', width: 375, height: 1440, path: '/personnel/discharges', act: openRow(/Ruben\.P/) },
    { board: 'Mobile-33-Phone-LOA-open', width: 375, height: 1480, path: '/personnel/loas', act: openRow(/Cpl\.Whitlock\.S/) },
    { board: 'Mobile-34-Phone-LOAs-next-op', width: 375, height: 1240, path: '/personnel/loas', act: page => dates(page, 'Next op') },
    { board: 'Mobile-35-Phone-LOAs-next-training', width: 375, height: 1240, path: '/personnel/loas', act: page => dates(page, 'Next training') },
    { board: 'Mobile-36-Phone-LOAs-date', width: 375, height: 1000, path: '/personnel/loas', act: selectDate },
    { board: 'Mobile-37-Phone-New-LOA', width: 375, height: 812, path: '/personnel/loas', act: newLoa(halfTerm, '30/10/2026', '01/11/2026') },
    { board: 'Mobile-38-Phone-New-LOA-late', width: 375, height: 812, path: '/personnel/loas', at: '2026-10-28T13:00:00Z', act: newLoa('Called in to work tonight.', '28/10/2026', '28/10/2026') },
    { board: 'Mobile-122-Tablet-Roster', width: 768, height: 1200, path: '/personnel/roster' },
    { board: 'Mobile-123-Tablet-LOAs', width: 768, height: 1260, path: '/personnel/loas' }
];

function sideBySide(left: Buffer, right: Buffer): Buffer {
    const a = PNG.sync.read(left);
    const b = PNG.sync.read(right);
    const out = new PNG({ width: a.width + 24 + b.width, height: Math.max(a.height, b.height) });
    out.data.fill(255);
    PNG.bitblt(a, out, 0, 0, a.width, a.height, 0, 0);
    PNG.bitblt(b, out, 0, 0, b.width, b.height, a.width + 24, 0);
    return PNG.sync.write(out);
}

test.describe('personnel screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.setFixedTime(new Date(pair.at ?? '2026-10-28T10:00:00Z'));
            await mockApi(page, { role: 'admin', claims: pair.claims, extra: personnelMocks().handlers });
            await page.goto(pair.path);
            await page.getByTestId('personnel').waitFor();
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page);
            await page.waitForLoadState('networkidle');
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
            const after = await page.screenshot();
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
