import { expect, type Browser } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { origin } from './origin';

export async function renderPage(browser: Browser, path: string, width: number, height: number, board = true) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
    await context.addInitScript(() => {
        let seed = 1;
        Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-11-04T12:00:00Z'));
    const css = (await readFile('public/fonts/fonts.css', 'utf8')).replaceAll('/fonts/', `${origin}/fonts/`);
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: css }));
    await page.route('https://fonts.gstatic.com/**', route => route.abort());
    await page.goto(`${origin}${path}`);
    await page.locator(board ? '#dc-root' : '#root > *').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() => [...document.fonts].map(font => `${font.family}:${font.weight}:${font.status}`));
    expect(fonts.filter(font => font.endsWith(':error'))).toEqual([]);
    expect(fonts.some(font => font.startsWith('Archivo:') && font.endsWith(':loaded'))).toBe(true);
    expect(fonts.some(font => font.startsWith('Material Icons:') && font.endsWith(':loaded'))).toBe(true);
    if (!board || path.includes('Home-1-Home')) expect(fonts.some(font => font.startsWith('JetBrains Mono:') && font.endsWith(':loaded'))).toBe(true);
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}::-webkit-scrollbar{display:none}' });
    return { page, context };
}
