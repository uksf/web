import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import type { RequestHandler } from 'msw';
import { guestShots } from '../../src/ui/guest-shots';
import { renderPage } from '../render';
import { clearActions, fundingHandler, fundingMonths, homeData, homeNow, ironWake1, liveIronWake2, liveNow, scheduleHandlers } from './home/home-fixtures';
import { mockApi, notificationsAt, type MockOptions } from './mock-api';

const folder = process.env.PAIRS_DIR;
const instagram = guestShots.map((base64, index) => ({ id: `i${index}`, base64 }));
const impersonated: Partial<MockOptions> = { claims: { impersonator: 'admin-1' } };

type Hubs = Awaited<ReturnType<typeof mockApi>>['hubs'];
type Pair = { board: string; width: number; height: number; now?: Date; data?: RequestHandler[]; options?: Partial<MockOptions>; act?: (page: Page, hubs: Hubs) => Promise<void>; full?: boolean; funding?: boolean };

const openNotifications = async (page: Page) => { await page.getByRole('button', { name: /^Notifications/ }).click(); await page.getByRole('dialog', { name: 'Notifications' }).waitFor(); };
const openProfile = async (page: Page) => { await page.getByRole('button', { name: 'Profile menu' }).click(); await page.getByRole('menu').waitFor(); };
const newVersion: Pair['act'] = async (page, hubs) => {
    await expect.poll(() => hubs.connected('utility')).toBe(true);
    hubs.send('utility', 'ReceiveFrontendUpdate', '13');
    await page.getByRole('button', { name: /New version/ }).first().waitFor();
};

const pairs: Pair[] = [
    { board: 'Home-1-Home', width: 1440, height: 1388, full: true },
    { board: 'Public-1-Home', width: 1440, height: 1388, options: { role: 'guest' }, full: true },
    { board: 'Home-10-No-main-op', width: 1440, height: 1388, data: scheduleHandlers([ironWake1]), full: true },
    { board: 'Home-11-No-action', width: 1440, height: 1317, data: clearActions(), full: true },
    { board: 'Home-12-TeamSpeak-empty', width: 1440, height: 1209, options: { online: { commanders: [], recruiters: [], members: [], guests: [] } }, full: true },
    { board: 'Home-13-Stop-viewing', width: 1440, height: 900, options: impersonated, act: openProfile },
    { board: 'Home-14-Funding-states', width: 1440, height: 1208, funding: true },
    { board: 'Home-2-Notifications', width: 1440, height: 900, act: openNotifications },
    { board: 'Home-3-Notifications-empty', width: 1440, height: 900, options: { notifications: [] }, act: openNotifications },
    { board: 'Home-4-Profile-menu', width: 1440, height: 900, act: openProfile },
    { board: 'Home-5-New-LOA', width: 1440, height: 900, act: async page => { await openProfile(page); await page.getByRole('menuitem', { name: /New LOA/ }).click(); await page.getByRole('dialog').waitFor(); } },
    { board: 'Home-6-Impersonating', width: 1440, height: 900, options: impersonated },
    { board: 'Home-7-New-version', width: 1440, height: 900, act: newVersion },
    { board: 'Home-8-Applicant', width: 1440, height: 1171, options: { role: 'applicant' }, full: true },
    { board: 'Home-9-Live-op', width: 1440, height: 1470, now: liveNow, data: scheduleHandlers([ironWake1, liveIronWake2]), full: true },
    { board: 'Mobile-116-Tablet-Home', width: 768, height: 2190, full: true },
    { board: 'Mobile-12-Phone-Home', width: 375, height: 1964, full: true },
    { board: 'Mobile-124-Phone-Profile-menu', width: 375, height: 812, act: openProfile },
    { board: 'Mobile-128-Phone-Impersonating', width: 375, height: 812, options: impersonated },
    { board: 'Mobile-131-Phone-New-version', width: 375, height: 812, act: newVersion },
    { board: 'Mobile-16-Phone-Notifications', width: 375, height: 812, act: openNotifications },
    { board: 'Mobile-22-Phone-Home-signed-out', width: 375, height: 1862, options: { role: 'guest' }, full: true },
    { board: 'W-Home-1-Home-fix', width: 1024, height: 1388, full: true }
];

function read(buffer: Buffer): PNG {
    return PNG.sync.read(buffer);
}

function stack(images: PNG[], gap: number, vertical: boolean): PNG {
    const width = vertical ? Math.max(...images.map(image => image.width)) : images.reduce((total, image) => total + image.width, 0) + gap * (images.length - 1);
    const height = vertical ? images.reduce((total, image) => total + image.height, 0) + gap * (images.length - 1) : Math.max(...images.map(image => image.height));
    const out = new PNG({ width, height });
    out.data.fill(255);
    let offset = 0;
    for (const image of images) {
        PNG.bitblt(image, out, 0, 0, image.width, image.height, vertical ? 0 : offset, vertical ? offset : 0);
        offset += (vertical ? image.height : image.width) + gap;
    }
    return out;
}

async function capture(browser: Browser, pair: Pair, data: RequestHandler[], target?: string): Promise<Buffer> {
    const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
    const page = await context.newPage();
    const now = pair.now ?? homeNow;
    await page.clock.setFixedTime(now);
    const { hubs } = await mockApi(page, { role: 'admin', notifications: notificationsAt(now.getTime()), instagram, ...pair.options, extra: [...data, ...homeData()] });
    await page.goto('/home');
    await page.locator('#main').waitFor();
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    if (pair.act) await pair.act(page, hubs);
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
    const shot = target ? await page.locator(target).screenshot() : await page.screenshot({ fullPage: pair.full });
    await context.close();
    return shot;
}

test.describe('screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const after = pair.funding
                ? stack(await Promise.all((['short', 'start', 'met', 'over'] as const).map(async state => read(await capture(browser, pair, [fundingHandler(fundingMonths[state])], '[data-testid="funding"]')))), 24, true)
                : read(await capture(browser, pair, pair.data ?? []));
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, PNG.sync.write(stack([after, read(before)], 24, false)));
        });
    }
});
