import { test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { http, type RequestHandler } from 'msw';
import { PNG } from 'pngjs';
import { renderPage } from '../../render';
import { apiUrl } from '../mock-api';
import { apiError, ok, openApplication, type Stage } from './fixtures';

const folder = process.env.PAIRS_DIR;
const now = new Date('2026-11-04T12:00:00Z');

type Pair = { board: string; width: number; height: number; stage: Stage | null; path?: string; passkey?: boolean; busy?: boolean; extra?: RequestHandler[]; act?: (page: Page) => Promise<void>; full?: boolean };

const identity = async (page: Page) => {
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('heading', { name: 'Identity' }).waitFor();
    await page.getByLabel('Email').fill('tom.mercer@example.com');
    for (const field of await page.locator('input[type=password]').all()) await field.fill('a-long-password');
    await page.getByLabel('First name').fill('Tom');
    await page.getByLabel('Last name').fill('Mercer');
    await page.getByLabel('Day').fill('14');
    await page.getByLabel('Month').fill('03');
    await page.getByLabel('Year').fill('1995');
    await page.getByRole('combobox', { name: 'Nation of Residence' }).click();
    await page.getByRole('option', { name: 'United Kingdom' }).click();
    await page.mouse.click(1, 300);
};
const held = () => http.post(`${apiUrl}/discordcode/3111`, () => new Promise<Response>(() => undefined));
const typePassword = async (page: Page, id: string, value: string) => { await page.locator(`#${id}`).locator('..').click(); await page.keyboard.type(value); };
const resetFill = (confirm: string) => async (page: Page) => {
    await page.getByLabel('Email').fill('tom.mercer@example.com');
    await typePassword(page, 'password', 'a-long-password');
    await typePassword(page, 'confirm', confirm);
};
const signInFill = async (page: Page) => { await page.getByLabel('Email').fill('tom.mercer@example.com'); await typePassword(page, 'password', 'a-long-password'); };
const requestReset = async (page: Page) => { await page.getByRole('button', { name: 'Reset Password' }).click(); await page.getByRole('heading', { name: 'Reset your password' }).waitFor(); };

const pairs: Pair[] = [
    { board: 'Apply-1-Information', width: 1440, height: 1380, stage: null },
    { board: 'Mobile-118-Tablet-Apply', width: 768, height: 1420, stage: null },
    { board: 'Mobile-14-Phone-Apply', width: 375, height: 1880, stage: null },
    { board: 'Apply-2-Identity', width: 1440, height: 1390, stage: null, act: identity },
    { board: 'Apply-10-Identity-passkey', width: 1440, height: 1340, stage: null, passkey: true, act: identity },
    { board: 'Apply-3-Email', width: 1440, height: 900, stage: 'unconfirmed' },
    { board: 'Apply-4-TeamSpeak', width: 1440, height: 900, stage: 'teamspeak' },
    { board: 'Apply-11-Steam', width: 1440, height: 900, stage: 'steam' },
    { board: 'Apply-5-Discord', width: 1440, height: 900, stage: 'discord' },
    { board: 'Apply-12-Communications-loading', width: 1440, height: 900, stage: 'discord', path: '/application?discordid=3111&validation=v2&added=true', busy: true, extra: [held()] },
    { board: 'Apply-6-Details', width: 1440, height: 1310, stage: 'details' },
    { board: 'Apply-7-Submitted', width: 1440, height: 1200, stage: 'submitted' },
    { board: 'W-Apply-7-Submitted-fix', width: 1024, height: 1200, stage: 'submitted' },
    { board: 'Apply-8-Accepted', width: 1440, height: 1260, stage: 'accepted' },
    { board: 'Apply-9-Rejected', width: 1440, height: 900, stage: 'rejected' },
    { board: 'Public-2-Sign-in', width: 1440, height: 900, stage: null, path: '/login' },
    { board: 'W-Public-2-Sign-in-fix', width: 1024, height: 900, stage: null, path: '/login' },
    { board: 'Mobile-117-Tablet-Sign-in', width: 768, height: 1024, stage: null, path: '/login' },
    { board: 'Mobile-13-Phone-Sign-in', width: 375, height: 812, stage: null, path: '/login' },
    { board: 'Public-3-Sign-in-filled', width: 1440, height: 900, stage: null, path: '/login', act: signInFill },
    { board: 'Public-4-Sign-in-error', width: 1440, height: 900, stage: null, path: '/login', extra: [http.post(`${apiUrl}/auth/login`, () => apiError('Your email or password was not recognised', 401))], act: async page => { await signInFill(page); await page.getByRole('button', { name: 'Sign in', exact: true }).click(); await page.getByRole('alert').waitFor(); } },
    { board: 'Public-5-Request-reset', width: 1440, height: 900, stage: null, path: '/login', act: requestReset },
    { board: 'Mobile-69-Phone-Reset-password', width: 375, height: 812, stage: null, path: '/login', act: requestReset },
    { board: 'Public-6-Reset-requested', width: 1440, height: 900, stage: null, path: '/login', extra: [http.post(`${apiUrl}/auth/passwordReset`, () => ok())], act: async page => { await requestReset(page); await page.getByLabel('Email').fill('tom.mercer@example.com'); await page.getByRole('button', { name: 'Send reset link' }).click(); await page.getByRole('heading', { name: 'Check your email' }).waitFor(); } },
    { board: 'Public-7-Reset-password', width: 1440, height: 900, stage: null, path: '/login?reset=reset-code' },
    { board: 'Public-9-Reset-password-mismatch', width: 1440, height: 900, stage: null, path: '/login?reset=reset-code', act: resetFill('a-long-passwort') },
    { board: 'Public-10-Reset-password-failed', width: 1440, height: 900, stage: null, path: '/login?reset=reset-code', extra: [http.post(`${apiUrl}/auth/passwordReset/reset-code`, () => apiError('Password reset failed (Invalid code)', 400))], act: async page => { await resetFill('a-long-password')(page); await page.getByRole('button', { name: 'Set password and sign in' }).click(); await page.getByRole('dialog').waitFor(); } }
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

test.describe('application screenshot pairs', () => {
    test.skip(!folder, 'Set PAIRS_DIR to write the pair images');
    for (const pair of pairs) {
        test(pair.board, async ({ browser }) => {
            const original = await renderPage(browser, `/design/originals/screens/${pair.board}.dc.html`, pair.width, pair.height);
            const before = await original.page.screenshot();
            await original.context.close();
            const context = await browser.newContext({ viewport: { width: pair.width, height: pair.height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
            const page = await context.newPage();
            if (!pair.passkey) await page.addInitScript(() => Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true }));
            await page.clock.setFixedTime(now);
            await openApplication(page, pair.stage, pair.extra ?? [], pair.path ?? '/application');
            await page.locator('#main').waitFor();
            if (!pair.busy) await page.waitForLoadState('networkidle');
            await page.evaluate(() => document.fonts.ready);
            if (pair.act) await pair.act(page);
            await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
            const after = await page.screenshot();
            await context.close();
            await mkdir(folder!, { recursive: true });
            await writeFile(`${folder}/${pair.board}.png`, sideBySide(after, before));
        });
    }
});
