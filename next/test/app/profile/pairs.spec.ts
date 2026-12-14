import { test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { http, HttpResponse } from 'msw';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import { apiUrl, type Role } from '../mock-api';
import { applicant, mockProfile, type ProfileMock } from './profile-mock';

const folder = process.env.PAIRS_DIR;
const now = new Date('2026-11-04T12:00:00Z');
const code = 'abcdefghijklmnopqrstuvwx';

type Pair = { board: string; width: number; height: number; path?: string; role?: Role; mock?: ProfileMock; init?: (page: Page) => Promise<void>; act?: (page: Page) => Promise<void> };

const reconnect = (page: Page) => page.getByRole('button', { name: 'Reconnect TeamSpeak' }).click();
const chooseName = async (page: Page) => {
    await reconnect(page);
    await page.getByRole('combobox', { name: 'TeamSpeak name' }).click();
    await page.getByRole('option', { name: 'Hartley laptop' }).click();
};
const requestCode = async (page: Page) => { await chooseName(page); await page.getByRole('button', { name: 'Request Code' }).click(); await page.getByLabel('Enter confirmation code').waitFor(); };
const failedConnect = http.post(`${apiUrl}/accounts/:id/teamspeak/:ts`, () => HttpResponse.json({ error: 'The code was wrong or has expired', statusCode: 400 }, { status: 400 }));

const pairs: Pair[] = [
    { board: 'Profile-1-Mine', width: 1440, height: 2900 },
    { board: 'Profile-2-Member', width: 1440, height: 2340, path: '/profile/member-2', role: 'admin' },
    { board: 'Profile-3-Change-name', width: 1440, height: 1000, act: page => page.getByRole('button', { name: 'Change name' }).click() },
    { board: 'Profile-4-Change-password', width: 1440, height: 1000, act: page => page.getByRole('button', { name: 'Change', exact: true }).click() },
    { board: 'Profile-5-TeamSpeak-select', width: 1440, height: 1000, act: chooseName },
    { board: 'Profile-6-TeamSpeak-code', width: 1440, height: 1000, act: requestCode },
    { board: 'Profile-7-Applicant', width: 1440, height: 920, role: 'applicant', mock: { self: applicant, passkeys: { hasPassword: true, passkeys: [] } } },
    { board: 'Profile-8-Discharged', width: 1440, height: 900, path: '/profile/member-3', role: 'admin' },
    { board: 'Profile-9-Passkey-remove', width: 1440, height: 1000, act: async page => { await page.getByRole('button', { name: 'Bitwarden options' }).click(); await page.getByRole('menuitem', { name: 'Remove passkey' }).click(); } },
    { board: 'Profile-10-TeamSpeak-connected', width: 1440, height: 1000, act: async page => { await requestCode(page); await page.getByLabel('Enter confirmation code').fill(code); await page.getByRole('heading', { name: 'TeamSpeak connected' }).waitFor(); } },
    { board: 'Profile-11-TeamSpeak-failed', width: 1440, height: 1000, mock: { extra: [failedConnect] }, act: async page => { await requestCode(page); await page.getByLabel('Enter confirmation code').fill(code); await page.getByRole('heading', { name: 'TeamSpeak did not connect' }).waitFor(); } },
    { board: 'Profile-12-Passkeys-unsupported', width: 1440, height: 2900, mock: { passkeys: { hasPassword: true, passkeys: [] } }, init: page => page.addInitScript(() => { Reflect.deleteProperty(window, 'PublicKeyCredential'); }) },
    { board: 'Profile-13-Discharged-public', width: 1440, height: 900, path: '/profile/member-3' },
    { board: 'Profile-14-Member-public', width: 1440, height: 2340, path: '/profile/member-2' },
    { board: 'W-Profile-1-Mine-fix', width: 1024, height: 2900 },
    { board: 'Mobile-119-Tablet-Profile', width: 768, height: 4250 },
    { board: 'Mobile-15-Phone-Profile', width: 375, height: 4640 }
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

test.describe('profile screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            await page.clock.setFixedTime(now);
            await pair.init?.(page);
            await mockProfile(page, { role: pair.role ?? 'member', notifications: [], ...pair.mock });
            await page.goto(pair.path ?? '/profile');
            await page.getByTestId('profile').waitFor();
            await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            await pair.act?.(page);
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
            const after = await page.screenshot({ fullPage: pair.height > 1000 });
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
