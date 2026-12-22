import { test, expect, type Page } from '@playwright/test';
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
    await expect(openPage(page, failed, board, true)).rejects.toThrow(`board script ${origin}${runtimePath}react-dom.production.min.js failed to load`);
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
    await expect(useDesignRuntime(page, origin, '/nonexistent-design-vendor')).rejects.toThrow(/design runtime asset \/nonexistent-design-vendor\/(react|react-dom)\.production\.min\.js is missing or unreadable|design runtime asset \/nonexistent-design-vendor\/babel\.min\.js is missing or unreadable/);
});

const editors = [
    { script: '/src/info-board-editor.ts', path: '/design/regenerated/screens/Info-6-Docs-editing.dc.html' },
    { script: '/src/ops-board-editor.ts', path: '/design/regenerated/screens/Ops-10-New-intel.dc.html' }
];

for (const { script, path } of editors) {
    test(`${path} renders with its editor and fails when ${script} does not load`, async ({ page }) => {
        const { failed } = await useDesignRuntime(page, origin);
        await openPage(page, failed, path, true);
        await page.route(`${origin}${script}`, route => route.fulfill({ status: 404 }));
        await expect(openPage(page, failed, path, true)).rejects.toThrow(`board script ${origin}${script} failed to load: HTTP 404`);
    });
}

test('an HTTP 500 from an editor module fails the render', async ({ page }) => {
    const { failed } = await useDesignRuntime(page, origin);
    await page.route(`${origin}${editors[1].script}`, route => route.fulfill({ status: 500 }));
    await expect(openPage(page, failed, editors[1].path, true)).rejects.toThrow(`board script ${origin}${editors[1].script} failed to load: HTTP 500`);
});

test('an editor dependency that fails after the root appears fails the render', async ({ page }) => {
    const { failed } = await useDesignRuntime(page, origin);
    const dependency = `${origin}/src/ui/rich-text-ops.tsx`;
    await page.route(`${dependency}*`, async route => {
        await page.locator('#dc-root').waitFor();
        await route.abort('connectionreset');
    });
    await expect(openPage(page, failed, editors[1].path, true)).rejects.toThrow(`board script ${dependency} failed to load: net::ERR_CONNECTION_RESET`);
});

const withBoard = (page: Page, change: (html: string) => string) => page.route(`${origin}${board}`, async route => route.fulfill({ contentType: 'text/html', body: change(await readFile(`.${board}`, 'utf8')) }));

test('an uncaught exception in a board script fails the render', async ({ page }) => {
    const { failed } = await useDesignRuntime(page, origin);
    await withBoard(page, html => html.replace('</head>', "<script>throw new Error('board probe exploded')</script></head>"));
    await expect(openPage(page, failed, board, true)).rejects.toThrow(`board script threw on ${origin}${board}: board probe exploded`);
});

test('board logic that does not evaluate fails the render', async ({ page }) => {
    const { failed } = await useDesignRuntime(page, origin);
    await withBoard(page, html => html.replace(/(<script[^>]*data-dc-script[^>]*>)/, "$1 throw new Error('logic probe exploded');"));
    await expect(openPage(page, failed, board, true)).rejects.toThrow(/design runtime reported an error: \[dc-runtime\] logic class eval FAILED for .*logic probe exploded/);
});
