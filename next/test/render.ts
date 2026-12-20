import { expect, type Browser, type Page, type Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { origin } from './origin';

export async function requireUsedFonts(page: Page) {
    const failures = await page.evaluate(async () => {
        const faces = [...document.fonts];
        const families = new Set(faces.map(face => face.family.replaceAll(/["']/g, '').toLowerCase()));
        const requests = new Set<string>();
        for (const element of document.querySelectorAll('*')) {
            if (![...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) && !(element instanceof HTMLInputElement && (element.value || element.placeholder))) continue;
            const style = getComputedStyle(element);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            for (const family of style.fontFamily.split(',').map(name => name.trim().replaceAll(/["']/g, ''))) {
                if (families.has(family.toLowerCase())) requests.add(`${style.fontStyle} ${style.fontWeight} ${style.fontSize} "${family}"`);
            }
        }
        const failures: string[] = [];
        for (const request of requests) {
            try { if (!(await document.fonts.load(request)).length) failures.push(request); }
            catch { failures.push(request); }
        }
        await document.fonts.ready;
        return failures;
    });
    expect(failures, 'used font faces failed to load').toEqual([]);
}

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
    const vendor = {
        'react.production.min.js': new URL('./vendor/react.production.min.js', import.meta.url),
        'react-dom.production.min.js': new URL('./vendor/react-dom.production.min.js', import.meta.url),
        'babel.min.js': new URL('./vendor/babel.min.js', import.meta.url),
    };
    const serveVendor = async (route: Route) => {
        const file = Object.entries(vendor).find(([name]) => route.request().url().includes(name))?.[1];
        if (!file) return route.abort();
        await route.fulfill({ contentType: 'text/javascript', body: await readFile(file) });
    };
    await page.route(/unpkg\.com/, serveVendor);
    await page.route(`${origin}/vendor/**`, serveVendor);
    await page.route('**/support.js', async route => {
        const response = await route.fetch();
        const body = (await response.text())
            .replaceAll('https://unpkg.com/react@18.3.1/umd/react.production.min.js', `${origin}/vendor/react.production.min.js`)
            .replaceAll('https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js', `${origin}/vendor/react-dom.production.min.js`)
            .replaceAll('https://unpkg.com/@babel/standalone@7.29.0/babel.min.js', `${origin}/vendor/babel.min.js`)
            .replaceAll('{ src: url, integrity: sri }', '{ src: url }');
        await route.fulfill({ contentType: 'text/javascript', body });
    });
    await page.goto(`${origin}${board || path.startsWith('/design/') ? '' : '/__boards'}${path}`);
    await page.locator(board ? '#dc-root' : '#root > *').waitFor();
    if (board) await page.waitForFunction(() => [...document.querySelectorAll<HTMLCanvasElement>('canvas[data-px]')].every(canvas => {
        const context = canvas.getContext('2d');
        return context && context.getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value !== 0);
    }));
    await page.evaluate(async () => {
        const faces = ['400 16px "Archivo"', '500 16px "Archivo"', '600 16px "Archivo"', '700 16px "Archivo"', '800 16px "Archivo"', '400 16px "JetBrains Mono"', '500 16px "JetBrains Mono"', '600 16px "JetBrains Mono"', '700 16px "JetBrains Mono"', '400 16px "Material Icons"'];
        await Promise.all(faces.map(face => document.fonts.load(face)));
        await document.fonts.ready;
    });
    if (await page.locator('[data-rich-text]').count()) await page.locator('[data-rich-text][data-ready]').first().waitFor({ timeout: 60_000 });
    await requireUsedFonts(page);
    if (path.includes('Docs-editing.dc.html') && path.includes('/regenerated/') || path === '/information/docs/editing') await page.locator('.ql-editor h1').waitFor();
    const fonts = await page.evaluate(() => [...document.fonts].map(font => `${font.family}:${font.weight}:${font.status}`));
    expect(fonts.filter(font => font.endsWith(':error'))).toEqual([]);
    expect(fonts.some(font => font.startsWith('Archivo:') && font.endsWith(':loaded'))).toBe(true);
    expect(fonts.some(font => font.startsWith('Material Icons:') && font.endsWith(':loaded'))).toBe(true);
    if (!board || path.includes('Home-1-Home')) expect(fonts.some(font => font.startsWith('JetBrains Mono:') && font.endsWith(':loaded'))).toBe(true);
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}::-webkit-scrollbar{display:none}' });
    return { page, context };
}
