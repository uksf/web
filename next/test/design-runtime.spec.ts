import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openPage } from './render';
import { origin } from './origin';
import { runtimePath, useDesignRuntime } from './design-runtime';

const board = '/design/originals/screens/Admin-1-Audit.dc.html';

test('original board loads React and ReactDOM from the local vendor copy', async ({ page }) => {
    const { failed } = await useDesignRuntime(page, origin);
    const requests: string[] = [];
    page.on('request', request => requests.push(request.url()));
    await openPage(page, failed, board, true);
    const runtime = await page.evaluate(() => ({
        react: (window as unknown as { React?: { version: string } }).React?.version,
        reactDom: (window as unknown as { ReactDOM?: { version: string } }).ReactDOM?.version,
    }));
    expect(runtime).toEqual({ react: '18.3.1', reactDom: '18.3.1-next-f1338f8080-20240426' });
    expect(requests.filter(url => url.includes('unpkg.com'))).toEqual([]);
    expect(requests).toContain(`${origin}${runtimePath}react.production.min.js`);
    expect(requests).toContain(`${origin}${runtimePath}react-dom.production.min.js`);
});

test('a failed ReactDOM script load fails the render at once with the script named', async ({ page }) => {
    const { failed } = await useDesignRuntime(page, origin);
    await page.route(`${origin}${runtimePath}react-dom.production.min.js`, route => route.abort());
    const started = Date.now();
    await expect(openPage(page, failed, board, true)).rejects.toThrow(`design runtime script ${origin}${runtimePath}react-dom.production.min.js failed to load`);
    expect(Date.now() - started).toBeLessThan(10_000);
});

test('a support.js that still points at unpkg.com fails the render at once without a network request', async ({ page }) => {
    const { failed } = await useDesignRuntime(page, origin);
    const original = await readFile('design/originals/screens/support.js', 'utf8');
    await page.route('**/support.js', route => route.fulfill({ contentType: 'text/javascript', body: original.replaceAll('{ src: url, integrity: sri }', '{ src: url }') }));
    const started = Date.now();
    await expect(openPage(page, failed, board, true)).rejects.toThrow(/design runtime requested https:\/\/unpkg\.com\/react(-dom)?@18\.3\.1\/umd\/\S+ from unpkg\.com/);
    expect(Date.now() - started).toBeLessThan(10_000);
});

test('a missing vendor file stops the render before the page loads', async ({ page }) => {
    await expect(useDesignRuntime(page, origin, '/nonexistent-design-vendor')).rejects.toThrow('design runtime asset /nonexistent-design-vendor/react.production.min.js is missing or unreadable');
});
