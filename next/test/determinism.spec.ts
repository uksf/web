import { test, expect, type Browser } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const boards = [
    ['Home-1-Home', 1440, 1388],
    ['Admin-1-Audit', 1440, 1100],
    ['Ops-01-Campaigns', 1440, 1300],
    ['Mobile-12-Phone-Home', 375, 1964],
    ['Mobile-116-Tablet-Home', 768, 2190],
    ['W-Apply-7-Submitted-fix', 1024, 1200],
] as const;

async function render(browser: Browser, name: string, width: number, height: number) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
    await context.addInitScript(() => {
        let seed = 1;
        Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-11-04T12:00:00Z'));
    const css = (await readFile('public/fonts/fonts.css', 'utf8')).replaceAll('/fonts/', 'http://127.0.0.1:4319/fonts/');
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: css }));
    await page.goto(`http://127.0.0.1:4319/design/originals/screens/${name}.dc.html`);
    await page.locator('#dc-root').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() => [...document.fonts].map(font => `${font.family}:${font.weight}:${font.status}`));
    expect(fonts.filter(font => font.endsWith(':error'))).toEqual([]);
    expect(fonts.some(font => font.startsWith('Archivo:') && font.endsWith(':loaded'))).toBe(true);
    expect(fonts.some(font => font.startsWith('Material Icons:') && font.endsWith(':loaded'))).toBe(true);
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}::-webkit-scrollbar{display:none}' });
    const image = await page.screenshot({ animations: 'disabled' });
    await context.close();
    return image;
}

for (const [name, width, height] of boards) {
    test(`${name} is deterministic`, async ({ browser }) => {
        const a = await render(browser, name, width, height);
        const b = await render(browser, name, width, height);
        expect(a.equals(b)).toBe(true);
    });
}
