import { test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { renderPage } from '../../render';
import { PNG } from 'pngjs';
import { http, HttpResponse } from 'msw';
import { guestShots } from '../../../src/ui/guest-shots';
import { apiUrl, type Role } from '../mock-api';
import { infoState, mockInfo, type InfoState } from './info-mock';

const folder = process.env.PAIRS_DIR;
const now = new Date('2026-12-14T12:00:00Z');

type Pair = { board: string; width: number; height: number; start: string; role?: Role; full?: boolean; data?: (state: InfoState) => void; act?: (page: Page) => Promise<void> };

const tree = (page: Page) => page.getByRole('navigation', { name: 'Docs' });
const openMedical = async (page: Page) => { await tree(page).getByRole('button', { name: 'Basic Training', exact: true }).click(); await tree(page).getByRole('button', { name: 'Medical', exact: true }).click(); };
const openSop = async (page: Page) => { await openMedical(page); await tree(page).getByRole('link', { name: 'Casualty care SOP' }).click(); await page.getByTestId('document').getByText('Return fire').waitFor(); };
const openBoard = async (page: Page) => { await page.getByRole('link', { name: 'Unit Tasks' }).click(); await page.getByTestId('columns').or(page.getByRole('tablist', { name: 'Columns' })).first().waitFor(); };
const openCard = async (page: Page) => { await openBoard(page); const tab = page.getByRole('tab', { name: /In Progress/ }); if (await tab.count()) await tab.click(); await page.locator('[data-card="c4"]').click(); await page.getByRole('dialog', { name: 'Card details' }).getByText('First session booked').waitFor(); };

const pairs: Pair[] = [
    { board: 'Info-1-Areas', width: 1440, height: 900, start: '/information' },
    { board: 'Info-2-About', width: 1440, height: 2360, start: '/information/about', full: true },
    { board: 'Public-8-About', width: 1440, height: 2360, start: '/information/about', role: 'guest', full: true },
    { board: 'Info-3-Docs', width: 1440, height: 900, start: '/information/docs', act: openMedical },
    { board: 'Info-4-Docs-folder', width: 1440, height: 900, start: '/information/docs', act: async page => { await openMedical(page); await tree(page).getByRole('button', { name: 'Options for Medical' }).click(); } },
    { board: 'Info-5-Docs-document', width: 1440, height: 900, start: '/information/docs', act: openSop },
    { board: 'Info-6-Docs-editing', width: 1440, height: 900, start: '/information/docs', act: async page => { await openSop(page); await page.getByRole('button', { name: 'Edit' }).click(); await page.locator('.rich-text-toolbar').waitFor(); } },
    { board: 'Info-7-Docs-new-folder', width: 1440, height: 900, start: '/information/docs', act: async page => { await page.getByRole('button', { name: 'Create new folder' }).click(); await page.getByRole('dialog').waitFor(); } },
    { board: 'Info-8-Boards', width: 1440, height: 900, start: '/information/boards', role: 'admin' },
    { board: 'Info-9-Boards-menu', width: 1440, height: 900, start: '/information/boards', role: 'admin', act: async page => { await page.getByRole('button', { name: 'Options for Campaign: Kestrel Ridge' }).click(); await page.getByRole('menu').waitFor(); } },
    { board: 'Info-10-Board-create', width: 1440, height: 900, start: '/information/boards', role: 'admin', act: async page => { await page.getByRole('button', { name: 'Create board' }).click(); await page.getByRole('dialog').waitFor(); } },
    { board: 'Info-11-Board', width: 1440, height: 900, start: '/information/boards', role: 'admin', act: openBoard },
    { board: 'Info-12-Card-details', width: 1440, height: 900, start: '/information/boards', act: openCard },
    { board: 'Info-13-Board-settings', width: 1440, height: 900, start: '/information/boards', role: 'admin', act: async page => { await openBoard(page); await page.getByRole('button', { name: 'Board settings' }).click(); await page.getByRole('dialog').getByText('Sabre Squadron').waitFor(); } },
    { board: 'Info-16-Docs-new-document', width: 1440, height: 900, start: '/information/docs', act: async page => { await tree(page).getByRole('button', { name: 'Create new document in Medical' }).click(); await page.getByRole('dialog').waitFor(); } },
    { board: 'Info-17-Boards-empty', width: 1440, height: 900, start: '/information/boards', role: 'admin', data: state => { state.boards = []; } },
    { board: 'Info-18-Board-access-denied', width: 1440, height: 900, start: '/information/boards', data: state => { state.boardStatus = 403; }, act: async page => { await page.getByRole('link', { name: 'Unit Tasks' }).click(); await page.getByText("You don't have access to this board").waitFor(); } },
    { board: 'Info-19-Docs-tree-hidden', width: 1440, height: 900, start: '/information/docs', act: async page => { await openSop(page); await page.getByRole('button', { name: 'Hide docs' }).click(); } },
    { board: 'Mobile-24-Phone-Information', width: 375, height: 1110, start: '/information', full: true },
    { board: 'Mobile-25-Phone-Docs', width: 375, height: 812, start: '/information/docs', act: openMedical },
    { board: 'Mobile-26-Phone-Docs-document', width: 375, height: 1040, start: '/information/docs', full: true, act: openSop },
    { board: 'Mobile-27-Phone-Boards', width: 375, height: 1410, start: '/information/boards', role: 'admin', full: true },
    { board: 'Mobile-28-Phone-Board', width: 375, height: 812, start: '/information/boards', role: 'admin', act: async page => { await openBoard(page); await page.getByRole('tab', { name: /In Progress/ }).click(); } },
    { board: 'Mobile-29-Phone-Card-details', width: 375, height: 812, start: '/information/boards', act: openCard },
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

test.describe('information screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.setFixedTime(now);
            const state = infoState();
            pair.data?.(state);
            await mockInfo(page, pair.role ?? 'member', state, [http.get(`${apiUrl}/instagram`, () => HttpResponse.json(guestShots.map((base64, index) => ({ id: `i${index}`, base64 })) ))]);
            await page.goto(pair.start);
            await page.locator('#main').waitFor();
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page);
            await page.waitForLoadState('networkidle');
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
            const after = await page.screenshot({ fullPage: pair.full });
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
