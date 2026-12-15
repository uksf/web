import { test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import { mockApi } from '../mock-api';
import { Recorder, route } from './admin-mocks';
import { adminHandlers, type AdminData } from './admin-handlers';
import { paged } from './log-fixtures';
import { failedRun, infrastructure, runningRun, runs } from './page-fixtures';
import { emptyHistory, momentSample, resourceEvents, resourceHistory, runSummaries, unsupportedLive, waitingLive } from './resource-fixtures';

const folder = process.env.PAIRS_DIR;

type Pair = { board: string; path: string; width: number; height: number; data?: AdminData; extra?: (recorder: Recorder) => ReturnType<typeof route>[]; act?: (page: Page) => Promise<void>; at?: string };

const click = (name: string | RegExp, exact = false) => async (page: Page) => { await page.getByRole('button', { name, exact }).first().click(); };
const row = (index: number) => async (page: Page) => { await page.locator('.lr:not(.lh), .qr').nth(index).click(); };
const held = () => new Promise<never>(() => undefined);
const pickRun = async (page: Page) => { await page.getByRole('combobox', { name: 'Recorded run' }).click(); await page.getByRole('option').first().click(); await page.locator('.rc2').first().waitFor(); };
const resources = (history: unknown = resourceHistory) => (recorder: Recorder) => [route(recorder, 'get', '/resources/history', history), route(recorder, 'get', '/resources/events', resourceEvents), route(recorder, 'get', '/resources/sample', momentSample)];
const live = '2026-12-12T20:15:00Z';

const pairs: Pair[] = [
    { board: 'Admin-1-Audit', path: '/admin/audit', width: 1440, height: 1100 },
    { board: 'Admin-4-Audit-open', path: '/admin/audit', width: 1440, height: 1100, act: row(4) },
    { board: 'Admin-2-Errors', path: '/admin/errors', width: 1440, height: 900 },
    { board: 'Admin-18-Errors-open', path: '/admin/errors', width: 1440, height: 900, act: row(2) },
    { board: 'Admin-3-Logs', path: '/admin/logs', width: 1440, height: 1100 },
    { board: 'Admin-12-Logs-no-matches', path: '/admin/logs', width: 1440, height: 900, extra: recorder => [route(recorder, 'get', '/logging/basic', request => new URL(request.url).searchParams.get('levels') ? paged([]) : paged([], 0))], act: async page => { await page.getByRole('textbox', { name: 'Filter' }).fill('teamspeak reconnect'); await page.getByRole('textbox', { name: 'Filter' }).blur(); await click('Error', true)(page); } },
    { board: 'Mobile-100-Tablet-Audit', path: '/admin/audit', width: 768, height: 1400 },
    { board: 'Mobile-39-Phone-Admin', path: '/admin/audit', width: 375, height: 1300, act: row(4) },
    { board: 'Mobile-101-Tablet-Errors', path: '/admin/errors', width: 768, height: 900 },
    { board: 'Mobile-102-Tablet-Logs', path: '/admin/logs', width: 768, height: 1220 },
    { board: 'Admin-7-Variables', path: '/admin/variables', width: 1440, height: 1100, act: click('DISCORD', true) },
    { board: 'Admin-8-Variables-key-taken', path: '/admin/variables', width: 1440, height: 1100, act: async page => { await click('DISCORD', true)(page); await page.getByRole('textbox', { name: 'Key', exact: true }).fill('DISCORD_BOT_ACCOUNT_ID'); await page.getByRole('textbox', { name: 'Item', exact: true }).fill('7344810665'); await page.getByText('That key is already in use').waitFor(); } },
    { board: 'Mobile-110-Tablet-Variables', path: '/admin/variables', width: 768, height: 900, act: async page => { await page.getByRole('combobox', { name: 'Group' }).click(); await page.getByRole('option', { name: 'DISCORD' }).click(); } },
    { board: 'Admin-10-Backups', path: '/admin/backups', width: 1440, height: 1250 },
    { board: 'Admin-11-Backups-browse', path: '/admin/backups', width: 1440, height: 1250, act: async page => { for (const name of ['Expand C:\\', 'Expand Server', 'Expand Arma']) await page.getByRole('button', { name }).click(); } },
    { board: 'Admin-13-Backup-running', path: '/admin/backups', width: 1440, height: 1250, data: { runs: [runningRun, ...runs] } },
    { board: 'Admin-14-Backup-failed', path: '/admin/backups', width: 1440, height: 1250, data: { runs: [failedRun, ...runs] } },
    { board: 'Admin-15-Backups-no-runs', path: '/admin/backups', width: 1440, height: 1250, data: { runs: [] } },
    { board: 'Admin-19-Backups-add-rule', path: '/admin/backups', width: 1440, height: 1250, act: async page => { await page.locator('.bk2 .en').nth(1).getByRole('button', { name: 'Add rule' }).click(); } },
    { board: 'Admin-5-Discord', path: '/admin/discord', width: 1440, height: 900 },
    { board: 'Mobile-103-Tablet-Discord', path: '/admin/discord', width: 768, height: 900 },
    { board: 'Admin-6-Tools', path: '/admin/tools', width: 1440, height: 900 },
    { board: 'Admin-16-Tools-running', path: '/admin/tools', width: 1440, height: 900, extra: recorder => [route(recorder, 'get', '/discord/roles', held)], act: click('Run Get Discord Roles') },
    { board: 'Admin-30-Tools-confirm', path: '/admin/tools', width: 1440, height: 900, act: click('Run Emergency Cleanup Stuck Builds') },
    { board: 'Admin-9-Servers', path: '/admin/servers', width: 1440, height: 900 },
    { board: 'Admin-17-Servers-up-to-date', path: '/admin/servers', width: 1440, height: 900, data: { current: infrastructure.upToDate, gameServers: infrastructure.stopped } },
    { board: 'Admin-20-Channels', path: '/admin/channels', width: 1440, height: 1000 },
    { board: 'Admin-21-Channels-not-published', path: '/admin/channels', width: 1440, height: 1000, act: click(/Server info/) },
    { board: 'Admin-22-Channels-add', path: '/admin/channels', width: 1440, height: 1000, act: async page => { await page.locator('.add10 button').click(); } },
    { board: 'Mobile-111-Tablet-Channels', path: '/admin/channels', width: 768, height: 1040 },
    { board: 'Admin-23-Resources', path: '/admin/resources', width: 1440, height: 2060, at: live },
    { board: 'Admin-24-Resources-hover', path: '/admin/resources', width: 1440, height: 2060, at: live, act: async page => { const chart = page.locator('.rc2').first(); const box = (await chart.boundingBox())!; await chart.hover({ position: { x: box.width * 0.58, y: 50 } }); } },
    { board: 'Admin-25-Resources-op', path: '/admin/resources', width: 1440, height: 2200, at: live, extra: resources(), act: async page => { await pickRun(page); const chart = page.locator('.rc2').first(); const box = (await chart.boundingBox())!; await chart.click({ position: { x: box.width * 0.45, y: 50 } }); await page.getByRole('region', { name: 'Selected moment' }).locator('table').first().waitFor(); } },
    { board: 'Admin-26-Resources-ops', path: '/admin/resources', width: 1440, height: 900, at: live, extra: recorder => [route(recorder, 'get', '/resources/runs/summary', runSummaries)], act: async page => { await click('Op summary')(page); await page.getByTestId('op-summary-row').first().waitFor(); } },
    { board: 'Admin-27-Resources-waiting', path: '/admin/resources', width: 1440, height: 600, data: { live: waitingLive } },
    { board: 'Admin-28-Resources-no-samples', path: '/admin/resources', width: 1440, height: 600, at: live, extra: resources(emptyHistory), act: async page => { await click('Last 1 h', true)(page); await page.getByText('No samples in this range').waitFor(); } },
    { board: 'Admin-29-Resources-unsupported', path: '/admin/resources', width: 1440, height: 600, data: { live: unsupportedLive } },
    { board: 'Mobile-99-Tablet-Resources', path: '/admin/resources', width: 768, height: 2580, at: live },
    { board: 'Mobile-84-Phone-Resources', path: '/admin/resources', width: 375, height: 2290, at: live },
    { board: 'Mobile-85-Phone-Resources-op', path: '/admin/resources', width: 375, height: 1420, at: live, extra: resources(), act: pickRun }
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

test.describe('admin screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            if (pair.at) await page.clock.setFixedTime(new Date(pair.at));
            const recorder = new Recorder();
            await mockApi(page, { role: 'admin', extra: [...(pair.extra?.(recorder) ?? []), ...adminHandlers(recorder, pair.data)] });
            await page.goto(pair.path);
            await page.locator('[data-testid="admin"]').waitFor();
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page);
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
            await page.waitForTimeout(300);
            const after = await page.screenshot({ fullPage: true });
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
