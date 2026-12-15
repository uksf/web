import { expect, test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import type { Role } from '../mock-api';
import { devBuild, now, workshopMods } from './fixtures';
import { mockModpack, type ModpackData } from './mock-modpack';

const folder = process.env.PAIRS_DIR;

type Pair = { board: string; width: number; height: number; path: string; role?: Role; data?: (data: ModpackData) => void; act?: (page: Page) => Promise<void>; full?: boolean };

const click = (name: string | RegExp, role: 'button' | 'link' | 'menuitem' = 'button') => async (page: Page) => { await page.getByRole(role, { name }).first().click(); };
const dialog = (name: string | RegExp) => async (page: Page) => { await click(name)(page); await page.getByRole('dialog').waitFor(); };
const noDraft = (data: ModpackData) => { data.releases = data.releases.slice(1); };
const attention = (data: ModpackData) => { data.mods = workshopMods(true); };
const failedFirst = (data: ModpackData) => { data.devBuilds = [devBuild(965, 2, 'fix(typhoon): HUD units match the HMD', '2026-10-27T13:40:00Z'), ...data.devBuilds.slice(1)]; };
const cancelledFirst = (data: ModpackData) => { data.devBuilds = [devBuild(965, 3, 'fix(statics): remove the phantom second seat', '2026-10-27T13:40:00Z'), ...data.devBuilds.slice(1)]; };

const pairs: Pair[] = [
    { board: 'Mod-1-Guide', width: 1440, height: 2700, path: '/modpack/guide', full: true },
    { board: 'W-Mod-1-Guide-fix', width: 1024, height: 2700, path: '/modpack/guide', full: true },
    { board: 'Mobile-75-Phone-Guide', width: 375, height: 1000, path: '/modpack/guide' },
    { board: 'Mod-2-Releases', width: 1440, height: 1250, path: '/modpack/releases?version=5.24.2' },
    { board: 'Mod-3-New-release', width: 1440, height: 1250, path: '/modpack/releases?version=5.24.2', data: noDraft, act: dialog('New release') },
    { board: 'Mod-12-Release-draft', width: 1440, height: 1250, path: '/modpack/releases' },
    { board: 'W-Mod-12-Release-draft-fix', width: 1024, height: 1250, path: '/modpack/releases' },
    { board: 'Mod-14-Release-draft-edit', width: 1440, height: 1250, path: '/modpack/releases', act: click('Edit draft') },
    { board: 'Mod-15-Release-draft-preview', width: 1440, height: 1250, path: '/modpack/releases', act: async page => { await click('Edit draft')(page); await page.getByRole('tab', { name: 'Preview' }).click(); } },
    { board: 'Mobile-107-Tablet-Releases', width: 768, height: 1300, path: '/modpack/releases?version=5.24.2' },
    { board: 'Mobile-76-Phone-Releases', width: 375, height: 1100, path: '/modpack/releases' },
    { board: 'Mobile-77-Phone-Release-open', width: 375, height: 1500, path: '/modpack/releases?version=5.24.2' },
    { board: 'Mod-4-Dev-build', width: 1440, height: 1000, path: '/modpack/builds-dev?build=build-963' },
    { board: 'Mod-13-Dev-build-running', width: 1440, height: 1000, path: '/modpack/builds-dev?build=build-964' },
    { board: 'Mod-5-New-build', width: 1440, height: 1000, path: '/modpack/builds-dev?build=build-963', act: dialog('New build') },
    { board: 'Mod-6-Dev-build-log', width: 1440, height: 1000, path: '/modpack/builds-dev?build=build-964&log=true' },
    { board: 'Mod-16-Dev-build-failed', width: 1440, height: 1180, path: '/modpack/builds-dev', data: failedFirst },
    { board: 'Mod-17-Dev-build-failed-log', width: 1440, height: 1000, path: '/modpack/builds-dev?build=build-965&log=true', data: failedFirst },
    { board: 'Mod-18-Dev-build-cancelled', width: 1440, height: 1000, path: '/modpack/builds-dev', data: cancelledFirst },
    { board: 'Mod-20-Dev-builds-none', width: 1440, height: 1000, path: '/modpack/builds-dev', data: data => { data.devBuilds = []; } },
    { board: 'Mod-21-Dev-build-none-selected', width: 1440, height: 1000, path: '/modpack/builds-dev?build=missing' },
    { board: 'Mobile-129-Phone-New-build', width: 375, height: 812, path: '/modpack/builds-dev', act: dialog('New build') },
    { board: 'Mobile-108-Tablet-Dev-build', width: 768, height: 900, path: '/modpack/builds-dev?build=build-964' },
    { board: 'Mobile-78-Phone-Dev-builds', width: 375, height: 1000, path: '/modpack/builds-dev' },
    { board: 'Mobile-79-Phone-Dev-build-open', width: 375, height: 1250, path: '/modpack/builds-dev?build=build-963' },
    { board: 'Mobile-83-Phone-Build-log', width: 375, height: 1000, path: '/modpack/builds-dev?build=build-964&log=true' },
    { board: 'Mod-7-RC-build', width: 1440, height: 1000, path: '/modpack/builds-rc' },
    { board: 'Mod-8-RC-build-log', width: 1440, height: 1000, path: '/modpack/builds-rc?version=5.24.3&build=build-2-rc0&log=true' },
    { board: 'Mod-22-RC-none', width: 1440, height: 1000, path: '/modpack/builds-rc', data: data => { data.rcBuilds = []; } },
    { board: 'Mobile-80-Phone-RC-builds', width: 375, height: 1000, path: '/modpack/builds-rc' },
    { board: 'Mobile-81-Phone-RC-build-open', width: 375, height: 1250, path: '/modpack/builds-rc?version=5.24.3&build=build-2-rc0' },
    { board: 'Mod-9-Workshop', width: 1440, height: 1250, path: '/modpack/workshop' },
    { board: 'Mod-10-Workshop-info', width: 1440, height: 1270, path: '/modpack/workshop', act: click('@CBA_A3') },
    { board: 'Mod-11-Install-mod', width: 1440, height: 1250, path: '/modpack/workshop', act: dialog('Install mod') },
    { board: 'Mod-23-Workshop-needs-attention', width: 1440, height: 1250, path: '/modpack/workshop', data: attention },
    { board: 'Mod-19-Workshop-intervention', width: 1440, height: 1250, path: '/modpack/workshop', data: attention, act: dialog('Select files to install') },
    { board: 'Mobile-82-Phone-Workshop', width: 375, height: 2000, path: '/modpack/workshop', data: attention }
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

test.describe('modpack screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot({ fullPage: pair.full });
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.setFixedTime(now);
            await mockModpack(page, pair.role ?? 'admin', pair.data);
            await page.goto(pair.path);
            await page.getByTestId('modpack').waitFor();
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page);
            await expect(page.getByTestId('modpack')).toBeVisible();
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
            const after = await page.screenshot({ fullPage: pair.full });
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
