import { test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import { notificationsAt } from '../mock-api';
import { initialState, mockCommand, requestAccounts } from '../command-org/command-mock';
import { members } from './fixtures';
import { openRequests, type RequestsMock } from './handlers';

const folder = process.env.PAIRS_DIR;
const now = new Date('2026-12-05T12:00:00Z');

type Pair = { board: string; width: number; height: number; mock?: RequestsMock; path?: string; act?: (page: Page) => Promise<void> };

const newRequest = (kind?: string) => async (page: Page) => {
    await page.getByRole('button', { name: 'New request' }).click();
    if (kind) await page.getByRole('tab', { name: kind }).click();
};
const pick = async (page: Page, label: string, option: string) => {
    await page.getByRole('combobox', { name: label, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
};
const chips = async (page: Page, label: string, values: string[]) => {
    for (const value of values) {
        await page.getByRole('combobox', { name: label }).fill(value);
        await page.getByRole('option', { name: value }).click();
    }
};
const reason = (page: Page, text: string) => page.getByLabel('Reason').fill(text);
const phoneKind = (kind: string) => async (page: Page) => {
    await page.getByRole('button', { name: 'New request' }).click();
    await page.getByRole('dialog').getByRole('button', { name: kind }).click();
};

const membersPage = '/command/members?member=m-holloway';
const fromMember = (page: Page, button: string | RegExp) => page.getByTestId('member-detail').getByRole('button', { name: button }).click();
const openMembers = async (page: Page) => {
    const state = initialState();
    await mockCommand(page, { state, notifications: notificationsAt(now.getTime()), extra: requestAccounts(state, members) });
    await page.goto(membersPage);
    await page.locator('#main').waitFor();
};

const training = async (page: Page) => {
    await chips(page, 'Members', ['Pte.Ellingham.O', 'Pte.Dunmore.W', 'Pte.Kowalski.J', 'LCpl.Fairbairn.G']);
    await chips(page, 'Training', ['Fast Rope Qualified', 'Night Vision']);
    await page.getByRole('checkbox').first().waitFor();
};

const pairs: Pair[] = [
    { board: 'Cmd-01-Requests', width: 1440, height: 1400 },
    { board: 'Cmd-02-Requests-empty', width: 1440, height: 1400, mock: { mine: [] } },
    { board: 'Cmd-03-1-Request-dialog', width: 1440, height: 900, act: newRequest() },
    { board: 'Cmd-03-2-Request-dialog', width: 1440, height: 900, act: async page => { await newRequest('Transfer')(page); await chips(page, 'Recipients', ['Pte.Wren.B']); await pick(page, 'New unit', 'Boat Troop'); await reason(page, 'Back from long-term LOA'); } },
    { board: 'Cmd-03-3-Request-dialog', width: 1440, height: 900, act: async page => { await newRequest('Assign role')(page); await chips(page, 'Recipients', ['Pte.Ellingham.O']); await pick(page, 'New role', 'Section 2IC'); await reason(page, 'Goes with the promotion'); } },
    { board: 'Cmd-03-4-Request-dialog', width: 1440, height: 900, act: async page => { await newRequest('Chain of command position')(page); await pick(page, 'Recipient', 'Sgt.Holloway.P'); await pick(page, 'Unit', 'SFM'); await pick(page, 'Position', 'NCOiC'); await reason(page, 'Has run SFM since the last NCOiC left'); } },
    { board: 'Cmd-03-5-Request-dialog', width: 1440, height: 900, act: async page => { await newRequest('Unit removal')(page); await pick(page, 'Recipient', 'Pte.Fenwick.C'); await pick(page, 'Unit', 'Pathfinders'); await reason(page, 'Has not attended Pathfinders training since August'); } },
    { board: 'Cmd-03-6-Request-dialog', width: 1440, height: 900, act: async page => { await newRequest('Medic attachment')(page); await pick(page, 'Recipient', 'Sgt.Holloway.P'); await pick(page, 'Troop', 'Air Troop'); await reason(page, 'Air Troop has no medic on main ops'); } },
    { board: 'Cmd-03-7-Request-dialog', width: 1440, height: 900, act: async page => { await newRequest('Discharge')(page); await chips(page, 'Recipients', ['Pte.Gallagher.S']); await reason(page, 'Inactive for 8 weeks with no LOA'); } },
    { board: 'Cmd-03-8-Request-filled', width: 1440, height: 900, act: async page => { await newRequest()(page); await chips(page, 'Recipients', ['Pte.Ellingham.O', 'Pte.Dunmore.W']); await pick(page, 'New rank', 'Lance Corporal'); await reason(page, 'Both lead fireteams well on main ops'); } },
    { board: 'Cmd-23-Requests-history', width: 1440, height: 900, path: '/command/requests/history' },
    { board: 'W-Cmd-23-Requests-history-fix', width: 1024, height: 900, path: '/command/requests/history' },
    { board: 'Cmd-24-Request-from-member', width: 1440, height: 1200, path: membersPage, act: async page => { await fromMember(page, /^Rank/); await page.getByRole('button', { name: 'Remove Sgt.Holloway.P' }).click(); await chips(page, 'Recipients', ['Pte.Ellingham.O']); await pick(page, 'New rank', 'Lance Corporal'); await reason(page, 'Leads a fireteam well on main ops'); } },
    { board: 'Cmd-25-Medic-from-member', width: 1440, height: 1200, path: membersPage, act: async page => { await fromMember(page, 'Change'); await pick(page, 'Troop', 'Air Troop'); await reason(page, 'Air Troop has no medic on main ops'); } },
    { board: 'Cmd-26-Update-training', width: 1440, height: 900, act: async page => { await newRequest('Update training')(page); await training(page); } },
    { board: 'Mobile-11-Tablet-Requests', width: 768, height: 2280 },
    { board: 'Mobile-21-Phone-Requests', width: 375, height: 1400 },
    { board: 'Mobile-40-Phone-New-request', width: 375, height: 812, act: async page => { await page.getByRole('button', { name: 'New request' }).click(); } },
    { board: 'Mobile-41-Phone-Request-rank', width: 375, height: 812, act: async page => { await phoneKind('Promote or demote')(page); await chips(page, 'Recipients', ['Pte.Ellingham.O', 'Pte.Dunmore.W']); await pick(page, 'New rank', 'Lance Corporal'); await reason(page, 'Both lead fireteams well on main ops'); } },
    { board: 'Mobile-42-Phone-Request-transfer', width: 375, height: 812, act: async page => { await phoneKind('Transfer')(page); await chips(page, 'Recipients', ['Pte.Wren.B']); await pick(page, 'New unit', 'Boat Troop'); await reason(page, 'Back from long-term LOA'); } },
    { board: 'Mobile-43-Phone-Request-role', width: 375, height: 812, act: async page => { await phoneKind('Assign role')(page); await chips(page, 'Recipients', ['Pte.Ellingham.O']); await pick(page, 'New role', 'Section 2IC'); await reason(page, 'Goes with the promotion'); } },
    { board: 'Mobile-44-Phone-Request-position', width: 375, height: 812, act: async page => { await phoneKind('Chain of command position')(page); await pick(page, 'Recipient', 'Sgt.Holloway.P'); await pick(page, 'Unit', 'SFM'); await pick(page, 'Position', 'NCOiC'); await reason(page, 'Has run SFM since the last NCOiC left'); } },
    { board: 'Mobile-45-Phone-Request-unit-removal', width: 375, height: 812, act: async page => { await phoneKind('Unit removal')(page); await pick(page, 'Recipient', 'Pte.Fenwick.C'); await pick(page, 'Unit', 'Pathfinders'); await reason(page, 'Has not attended Pathfinders training since August'); } },
    { board: 'Mobile-46-Phone-Request-medic', width: 375, height: 812, act: async page => { await phoneKind('Medic attachment')(page); await pick(page, 'Recipient', 'Sgt.Holloway.P'); await pick(page, 'Troop', 'Air Troop'); await reason(page, 'Air Troop has no medic on main ops'); } },
    { board: 'Mobile-47-Phone-Request-discharge', width: 375, height: 812, act: async page => { await phoneKind('Discharge')(page); await chips(page, 'Recipients', ['Pte.Gallagher.S']); await reason(page, 'Inactive for 8 weeks with no LOA'); } },
    { board: 'Mobile-48-Phone-Update-training', width: 375, height: 812, act: async page => { await phoneKind('Update training')(page); await training(page); } },
    { board: 'Mobile-49-Phone-Request-open', width: 375, height: 812, act: async page => { await page.getByRole('button', { name: /Promotion Pte.Ellingham.O/ }).click(); } },
    { board: 'Mobile-50-Phone-Request-override', width: 375, height: 812, act: async page => { await page.getByRole('button', { name: /LOA Pte.Fenwick.C/ }).click(); } },
    { board: 'Mobile-51-Phone-History-open', width: 375, height: 812, act: async page => { await page.getByRole('button', { name: /Promotion Pte.Kowalski.J/ }).click(); } }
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

test.describe('command requests screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.setFixedTime(now);
            if (pair.path === membersPage) await openMembers(page);
            else await openRequests(page, pair.mock, { notifications: notificationsAt(now.getTime()) }, pair.path);
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page);
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
            await page.mouse.move(0, 0);
            const after = await page.screenshot();
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
