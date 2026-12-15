import { test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import { initialState, mockCommand, requestAccounts } from './command-mock';

const folder = process.env.PAIRS_DIR;
const now = new Date('2026-11-04T12:00:00Z');

type Pair = { board: string; width: number; height: number; path: string; act?: (page: Page) => Promise<void> };

const click = (name: string | RegExp, role: 'button' | 'tab' = 'button') => async (page: Page) => {
    const exact = page.getByRole(role, { name, exact: true });
    const target = typeof name === 'string' && !await exact.count() ? page.getByRole(role, { name: new RegExp(`${name}$`) }) : exact;
    await target.first().click();
};
const steps = (...actions: ((page: Page) => Promise<void>)[]) => async (page: Page) => { for (const action of actions) await action(page); };
const fill = (label: string, value: string) => async (page: Page) => { await page.getByLabel(label, { exact: true }).last().fill(value); await page.waitForTimeout(400); };
const chips = (label: string, values: string[]) => async (page: Page) => {
    for (const value of values) {
        await page.getByRole('dialog', { name: 'New request' }).getByRole('combobox', { name: label }).fill(value);
        await page.getByRole('option', { name: value, exact: true }).click();
    }
};
const drag = async (page: Page) => {
    const target = await page.getByTestId('unit-row').filter({ hasText: 'Air Troop' }).boundingBox();
    if (!target) throw new Error('Air Troop row has no bounding box');
    await page.getByRole('button', { name: 'Move Mortars' }).hover();
    await page.mouse.down();
    await page.mouse.move(target.x + 60, target.y + target.height / 2, { steps: 8 });
    await page.mouse.move(target.x + 62, target.y + target.height / 2);
    await page.getByText('Move into', { exact: false }).waitFor();
};

const pairs: Pair[] = [
    { board: 'Cmd-04-Members', width: 1440, height: 1200, path: '/command/members?member=m-holloway' },
    { board: 'Cmd-05-Member-expanded', width: 1440, height: 1200, path: '/command/members?member=m-fairbairn' },
    { board: 'Cmd-06-Members-view-mode', width: 1440, height: 1200, path: '/command/members', act: click('My CoC') },
    { board: 'Cmd-07-Members-grouped', width: 1440, height: 1200, path: '/command/members?member=m-holloway', act: click('Group by unit') },
    { board: 'Cmd-08-Edit-training', width: 1440, height: 1200, path: '/command/members?member=m-holloway', act: steps(click('Add or remove'), chips('Training', ['Fast Rope Qualified', 'Night Vision'])) },
    { board: 'Cmd-27-Member-not-attached', width: 1440, height: 1200, path: '/command/members?group=true&member=m-holloway' },
    { board: 'Mobile-109-Tablet-Members', width: 768, height: 1140, path: '/command/members?member=m-holloway' },
    { board: 'Cmd-09-Units', width: 1440, height: 1000, path: '/command/units' },
    { board: 'Cmd-10-Edit-unit', width: 1440, height: 1000, path: '/command/units', act: click('Air Troop') },
    { board: 'Cmd-11-Add-unit', width: 1440, height: 1000, path: '/command/units', act: click('Add unit') },
    { board: 'Cmd-28-Edit-unit-changed', width: 1440, height: 1000, path: '/command/units', act: steps(click('Air Troop'), fill('TeamSpeak group ID', '140')) },
    { board: 'Cmd-29-Move-unit', width: 1440, height: 1000, path: '/command/units', act: drag },
    { board: 'Cmd-30-Delete-unit', width: 1440, height: 1000, path: '/command/units', act: steps(click('Air Troop'), click('Delete unit')) },
    { board: 'Cmd-31-Units-auxiliary', width: 1440, height: 1000, path: '/command/units', act: click('Auxiliary', 'tab') },
    { board: 'Cmd-32-Add-unit-name-taken', width: 1440, height: 1000, path: '/command/units', act: steps(click('Add unit'), fill('Unit name', 'Air Troop'), fill('Short name', 'Air Troop')) },
    { board: 'Cmd-12-Ranks', width: 1440, height: 1583, path: '/command/ranks' },
    { board: 'Cmd-13-Add-rank', width: 1440, height: 1622, path: '/command/ranks', act: steps(click('Add rank'), fill('Name', 'Staff Sergeant'), fill('Abbreviation', 'SSgt')) },
    { board: 'Cmd-17-Insert-rank', width: 1440, height: 1642, path: '/command/ranks', act: steps(click('Insert a rank after Sergeant'), fill('Name', 'Staff Sergeant'), fill('Abbreviation', 'SSgt'), fill('TeamSpeak group', '15'), fill('Discord role ID', '412058932403240971')) },
    { board: 'Cmd-18-Edit-rank', width: 1440, height: 1583, path: '/command/ranks', act: click('Edit Corporal') },
    { board: 'Cmd-19-Delete-rank', width: 1440, height: 900, path: '/command/ranks', act: click('Delete Corporal') },
    { board: 'Cmd-20-Delete-unused-rank', width: 1440, height: 900, path: '/command/ranks', act: click('Delete Captain') },
    { board: 'Cmd-14-Roles', width: 1440, height: 1660, path: '/command/roles' },
    { board: 'Cmd-21-Add-role', width: 1440, height: 1660, path: '/command/roles', act: steps(click('New role name'), fill('Role name', 'Signaller')) },
    { board: 'Cmd-15-Training', width: 1440, height: 2324, path: '/command/training' },
    { board: 'Cmd-16-Add-training', width: 1440, height: 2382, path: '/command/training', act: steps(click('Add Aviation training'), fill('Training', 'Combat Ready Puma'), fill('Short name', 'Puma'), fill('TeamSpeak', '125')) },
    { board: 'Cmd-22-Delete-training', width: 1440, height: 900, path: '/command/training', act: click('Delete Sniper Qualified') },
    { board: 'Mobile-52-Phone-Members', width: 375, height: 1250, path: '/command/members' },
    { board: 'Mobile-53-Phone-Members-by-unit', width: 375, height: 1250, path: '/command/members?group=true' },
    { board: 'Mobile-54-Phone-Member-open', width: 375, height: 920, path: '/command/members?member=m-holloway' },
    { board: 'Mobile-55-Phone-Member-outside-SFM', width: 375, height: 812, path: '/command/members?member=m-fairbairn' },
    { board: 'Mobile-56-Phone-Member-no-troop', width: 375, height: 920, path: '/command/members?member=m-holloway' },
    { board: 'Mobile-57-Phone-Units', width: 375, height: 1000, path: '/command/units' },
    { board: 'Mobile-58-Phone-Unit-open', width: 375, height: 1000, path: '/command/units', act: click('Air Troop') },
    { board: 'Mobile-59-Phone-Add-unit', width: 375, height: 1000, path: '/command/units', act: click('Add unit') },
    { board: 'Mobile-60-Phone-Ranks', width: 375, height: 1000, path: '/command/ranks' },
    { board: 'Mobile-61-Phone-Rank-open', width: 375, height: 1000, path: '/command/ranks', act: click(/^Corporal/) },
    { board: 'Mobile-62-Phone-Add-rank', width: 375, height: 1000, path: '/command/ranks', act: click('Add rank') },
    { board: 'Mobile-63-Phone-Roles', width: 375, height: 1000, path: '/command/roles' },
    { board: 'Mobile-64-Phone-Role-open', width: 375, height: 1000, path: '/command/roles', act: click(/^Combat Medic/) },
    { board: 'Mobile-65-Phone-Add-role', width: 375, height: 1000, path: '/command/roles', act: click('Add role') },
    { board: 'Mobile-66-Phone-Training', width: 375, height: 1000, path: '/command/training' },
    { board: 'Mobile-67-Phone-Training-open', width: 375, height: 1000, path: '/command/training', act: async page => { await page.getByRole('button', { name: /^Sniper Qualified/ }).click(); } },
    { board: 'Mobile-68-Phone-Add-training', width: 375, height: 1000, path: '/command/training', act: click('Add training') }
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

test.describe('command screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.setFixedTime(now);
            const state = initialState();
            const mock = await mockCommand(page, { state, extra: requestAccounts(state) });
            if (pair.board === 'Mobile-56-Phone-Member-no-troop' || pair.board === 'Cmd-27-Member-not-attached') {
                const holloway = mock.state.census.find(member => member.id === 'm-holloway');
                if (holloway) holloway.attachedTroop = null;
            }
            if (pair.board === 'Cmd-08-Edit-training') state.trainings.push({ id: 'training-fast-rope', name: 'Fast Rope Qualified', shortName: 'Fast Rope', teamspeakGroup: '' }, { id: 'training-night', name: 'Night Vision', shortName: 'NV', teamspeakGroup: '' });
            await page.goto(pair.path);
            await page.locator('#main').waitFor();
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page);
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
            const after = await page.screenshot();
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
