import { expect, test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { HttpResponse } from 'msw';
import { PNG } from 'pngjs';
import { opsServersBoards } from '../../../src/ops-servers-boards';
import { renderPage } from '../../render';
import { mockApi } from '../mock-api';
import type { MockHubs } from '../mock-hubs';
import { npcsHandlers, wav, type NpcsMock } from './npcs-fixtures';
import { failedLaunch, fixedNow, launchWarnings, serversHandlers, type Call, type ServersMock } from './servers-fixtures';

const folder = process.env.PAIRS_DIR;
type Act = (page: Page, hubs: MockHubs) => Promise<void>;
type Pair = { path: string; servers?: ServersMock; npcs?: NpcsMock; who?: 'admin' | 'servers'; act?: Act };

const logLines = ['20:00:01 Mission file: kr_iron_wake_3', '20:00:01 Mission world: Chernarus', '20:00:02 [uksf] (common) INFO: Ready', '20:00:03 Warning Message: No entry bin\\config.bin/CfgVehicles', '20:00:04 [ace] (medical) ERROR: Failed to load', ...Array.from({ length: 60 }, (_, index) => `20:01:${String(index).padStart(2, '0')} [cba] (events) INFO: Event ${index}`)];
const click = (name: string | RegExp, role: 'button' | 'link' = 'button'): Act => async page => { await page.getByRole(role, { name }).first().click(); };
const pickServer = (name: string): Act => async page => { await page.getByRole('link', { name: new RegExp(name) }).first().click(); };
const menuItem = (name: string): Act => async page => { await page.getByRole('menuitem', { name: new RegExp(name) }).click(); };
const chain = (...acts: Act[]): Act => async (page, hubs) => { for (const act of acts) await act(page, hubs); };
const launch: Act = async page => {
    await page.getByRole('combobox', { name: 'Mission' }).click();
    await page.getByRole('option', { name: /kr_iron_wake_3/ }).click();
    await page.getByRole('button', { name: /Launch$/ }).click();
    await page.locator('.ll4').waitFor();
};
const openLog: Act = async (page, hubs) => {
    await page.getByRole('link', { name: /Server log/ }).click();
    await expect(async () => { hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', logLines, 0, true); await expect(page.getByTestId('log-lines')).toContainText('Mission file', { timeout: 500 }); }).toPass();
};
const drop: Act = async page => {
    const data = await page.evaluateHandle(() => { const transfer = new DataTransfer(); transfer.items.add(new File(['x'], 'op.pbo')); return transfer; });
    await page.locator('.rel').first().dispatchEvent('dragenter', { dataTransfer: data });
};
const liveStopped: Act = async (page, hubs) => {
    await expect.poll(() => hubs.connected('servers')).toBe(true);
    await page.route('**/hub/servers/negotiate**', route => route.abort());
    hubs.drop('servers');
    await page.clock.fastForward(5000);
    await page.locator('.lu').waitFor();
};
const upload = (name: string, seconds: number): Act => async page => {
    await page.getByRole('link', { name: /Upload voice/ }).first().click();
    await page.locator('#ops-voice-file').setInputFiles({ name: `${name.toLowerCase()}_sample.wav`, mimeType: 'audio/wav', buffer: wav(seconds) });
    await page.getByLabel('Name').fill(name);
};

const servers = '/operations/servers';
const npcs = '/operations/npcs';
const pairs: Record<string, Pair> = {
    'Ops-17-Servers': { path: servers },
    'Ops-30-Servers-control-disabled': { path: servers, who: 'servers', servers: { disabled: true }, act: pickServer('Quaternary') },
    'Ops-31-Servers-running': { path: servers, act: pickServer('Tertiary') },
    'Ops-32-Servers-empty': { path: servers, servers: { servers: [] } },
    'Ops-33-Servers-drop': { path: servers, act: drop },
    'Ops-52-Server-offline': { path: servers, act: pickServer('Quaternary') },
    'Ops-54-Launch-failed': { path: servers, servers: { launch: () => HttpResponse.json(failedLaunch, { status: 400 }) }, act: chain(pickServer('Quaternary'), launch) },
    'Ops-55-Launched-warnings': { path: servers, servers: { launch: () => HttpResponse.json(launchWarnings) }, act: chain(pickServer('Quaternary'), launch) },
    'Ops-60-Servers-load-failed': { path: servers, servers: { failList: true } },
    'Ops-61-Servers-live-stopped': { path: servers, act: liveStopped },
    'Ops-57-Stop-server': { path: servers, act: click('Stop') },
    'Ops-58-Server-delete': { path: servers, act: chain(pickServer('Quaternary'), click('Delete Quaternary')) },
    'Ops-59-Kill-all': { path: servers, act: click(/Kill \d+ Arma/) },
    'Ops-18-Add-server': { path: servers, act: click(/Add server/, 'link') },
    'Ops-19-Edit-server': { path: servers, act: chain(pickServer('RC'), click(/Edit/, 'link')) },
    'Ops-53-Mission-picker': { path: servers, act: chain(pickServer('Quaternary'), async page => { await page.getByRole('combobox', { name: 'Mission' }).click(); }) },
    'Ops-56-Server-log': { path: servers, act: openLog },
    'Mobile-92-Phone-Servers': { path: servers },
    'Mobile-104-Tablet-Servers': { path: servers },
    'Mobile-105-Tablet-Edit-server': { path: servers, act: chain(click(/^Server/), menuItem('RC'), click(/Edit/, 'link')) },
    'Mobile-93-Phone-Server': { path: servers, act: pickServer('Main') },
    'Mobile-94-Phone-Server-offline': { path: servers, act: pickServer('Quaternary') },
    'Mobile-95-Phone-Launch-failed': { path: servers, servers: { launch: () => HttpResponse.json(failedLaunch, { status: 400 }) }, act: chain(pickServer('Quaternary'), launch) },
    'Mobile-96-Phone-Server-log': { path: servers, act: chain(pickServer('Main'), openLog) },
    'Mobile-97-Phone-Edit-server': { path: servers, act: chain(pickServer('RC'), click(/Edit/, 'link')) },
    'Mobile-98-Phone-Add-server': { path: servers, act: click(/Add server/, 'link') },
    'Ops-14-NPCs': { path: npcs, act: pickServer('Farid') },
    'W-Ops-14-NPCs-fix': { path: npcs, act: pickServer('Farid') },
    'Mobile-106-Tablet-NPCs': { path: npcs, act: chain(click(/^Voice/), menuItem('Farid')) },
    'Ops-15-NPC-moods': { path: npcs, act: pickServer('village_chief') },
    'Ops-39-NPC-generating': { path: npcs },
    'Ops-40-NPCs-empty': { path: npcs, npcs: { families: [] } },
    'Ops-50-NPCs-no-match': { path: npcs, act: async page => { await page.getByLabel('Filter voices').fill('sergei'); } },
    'Ops-51-NPC-error': { path: npcs, npcs: { failGenerate: true }, act: chain(pickServer('Radio operator'), click('Generate missing'), async page => { await page.getByRole('alert').waitFor(); }) },
    'Ops-16-Upload-voice': { path: npcs, act: upload('Interpreter', 8.4) },
    'Ops-48-Upload-voice-invalid': { path: npcs, act: upload('Hassan', 2.1) },
    'Ops-49-NPC-delete': { path: npcs, act: chain(pickServer('Farid'), click('Delete voice')) },
    'Mobile-89-Phone-NPCs': { path: npcs },
    'Mobile-90-Phone-NPC-voice': { path: npcs, act: pickServer('Dmitri') },
    'Mobile-91-Phone-Upload-voice': { path: npcs, act: upload('Interpreter', 8.4) }
};

function sideBySide(left: Buffer, right: Buffer): Buffer {
    const a = PNG.sync.read(left);
    const b = PNG.sync.read(right);
    const out = new PNG({ width: a.width + 24 + b.width, height: Math.max(a.height, b.height) });
    out.data.fill(255);
    PNG.bitblt(a, out, 0, 0, a.width, a.height, 0, 0);
    PNG.bitblt(b, out, 0, 0, b.width, b.height, a.width + 24, 0);
    return PNG.sync.write(out);
}

test.describe('ops-servers screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const board of opsServersBoards) {
        const pair = pairs[board.id];
        test(board.id, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${board.id}.dc.html`, board.width, board.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: board.width, height: board.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.install({ time: fixedNow });
            const calls: Call[] = [];
            const claims = pair.who === 'servers' ? { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['SERVERS'] } : undefined;
            const { hubs } = await mockApi(page, { role: pair.who === 'servers' ? 'member' : 'admin', claims, extra: [...serversHandlers(pair.servers ?? {}, calls), ...npcsHandlers(pair.npcs ?? {}, calls)] });
            await page.goto(pair.path);
            await page.locator('#main').waitFor();
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page, hubs);
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
            const after = await page.screenshot();
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${board.id}.png`, sideBySide(after, before));
        });
    }
});
