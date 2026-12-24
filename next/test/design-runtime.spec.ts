import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openPage } from './render';
import { cacheDirFor } from '../scripts/board.mjs';
import { origin } from './origin';
import { runtimePath, useDesignRuntime, type DesignRuntime } from './design-runtime';

const board = '/design/originals/screens/Admin-1-Audit.dc.html';

test('original board loads React and ReactDOM from the local vendor copy', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    const requests: string[] = [];
    page.on('request', request => requests.push(request.url()));
    await openPage(page, runtime, board, true);
    const versions = await page.evaluate(() => ({
        react: (window as unknown as { React?: { version: string } }).React?.version,
        reactDom: (window as unknown as { ReactDOM?: { version: string } }).ReactDOM?.version,
    }));
    expect(versions).toEqual({ react: '18.3.1', reactDom: '18.3.1-next-f1338f8080-20240426' });
    expect(requests.filter(url => url.includes('unpkg.com'))).toEqual([]);
    expect(requests).toContain(`${origin}${runtimePath}react.production.min.js`);
    expect(requests).toContain(`${origin}${runtimePath}react-dom.production.min.js`);
});

test('a failed ReactDOM script load fails the render at once with the script named', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await page.route(`${origin}${runtimePath}react-dom.production.min.js`, route => route.abort());
    const started = Date.now();
    await expect(openPage(page, runtime, board, true)).rejects.toThrow(`board script ${origin}${runtimePath}react-dom.production.min.js failed to load`);
    expect(Date.now() - started).toBeLessThan(10_000);
});

test('a support.js that still points at unpkg.com fails the render at once without a network request', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    const original = await readFile('design/originals/screens/support.js', 'utf8');
    await page.route('**/support.js', route => route.fulfill({ contentType: 'text/javascript', body: original.replaceAll('{ src: url, integrity: sri }', '{ src: url }') }));
    const started = Date.now();
    await expect(openPage(page, runtime, board, true)).rejects.toThrow(/design runtime requested https:\/\/unpkg\.com\/react(-dom)?@18\.3\.1\/umd\/\S+ from unpkg\.com/);
    expect(Date.now() - started).toBeLessThan(10_000);
});

test('a missing vendor file stops the render before the page loads', async ({ page }) => {
    await expect(useDesignRuntime(page, origin, '/nonexistent-design-vendor')).rejects.toThrow(/design runtime asset \/nonexistent-design-vendor\/(react\.production|react-dom\.production|babel)\.min\.js is missing or unreadable/);
});

const editors = [
    { script: '/src/info-board-editor.ts', path: '/design/regenerated/screens/Info-6-Docs-editing.dc.html' },
    { script: '/src/ops-board-editor.ts', path: '/design/regenerated/screens/Ops-10-New-intel.dc.html' }
];

for (const { script, path } of editors) {
    test(`${path} renders with its editor and fails when ${script} does not load`, async ({ page }) => {
        const runtime = await useDesignRuntime(page, origin);
        await openPage(page, runtime, path, true);
        await page.route(`${origin}${script}`, route => route.fulfill({ status: 404 }));
        await expect(openPage(page, runtime, path, true)).rejects.toThrow(`board script ${origin}${script} failed to load: HTTP 404`);
    });
}

test('an HTTP 500 from an editor module fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await page.route(`${origin}${editors[1].script}`, route => route.fulfill({ status: 500 }));
    await expect(openPage(page, runtime, editors[1].path, true)).rejects.toThrow(`board script ${origin}${editors[1].script} failed to load: HTTP 500`);
});

test('an editor dependency that fails after the root appears fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    const dependency = `${origin}/src/ui/rich-text-ops.tsx`;
    await page.route(`${dependency}*`, async route => {
        await page.locator('#dc-root').waitFor();
        await route.abort('connectionreset');
    });
    await expect(openPage(page, runtime, editors[1].path, true)).rejects.toThrow(`board script ${dependency} failed to load: net::ERR_CONNECTION_RESET`);
});

const withBoard = (page: Page, change: (html: string) => string) => page.route(`${origin}${board}`, async route => route.fulfill({ contentType: 'text/html', body: change(await readFile(`.${board}`, 'utf8')) }));

test('an uncaught exception in a board script fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await withBoard(page, html => html.replace('</head>', "<script>throw new Error('board probe exploded')</script></head>"));
    await expect(openPage(page, runtime, board, true)).rejects.toThrow(`board script threw on ${origin}${board}: board probe exploded`);
});

test('board logic that does not evaluate fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await withBoard(page, html => html.replace(/(<script[^>]*data-dc-script[^>]*>)/, "$1 throw new Error('logic probe exploded');"));
    await expect(openPage(page, runtime, board, true)).rejects.toThrow(/design runtime reported an error: \[dc-runtime\] logic class eval FAILED for .*logic probe exploded/);
});

const depPath = `/${cacheDirFor(4319)}/deps/react-dom_client.js`;

function depProbe(query = '') {
    return `<!doctype html><div id="root"></div><script type="module">try { await import('${depPath}${query}'); document.querySelector('#root').textContent = 'ready'; } catch { location.reload(); }</script>`;
}

async function answerDependency(page: Page, statuses: number[], html: (visit: number) => string = () => depProbe()) {
    let hits = 0;
    let visits = 0;
    await page.route(`**${depPath}*`, route => {
        const status = statuses[Math.min(hits, statuses.length - 1)];
        hits += 1;
        if (status >= 400) return route.fulfill({ status, contentType: 'text/plain', body: status === 504 ? 'Outdated Optimize Dep' : 'missing' });
        return route.fulfill({ contentType: 'text/javascript', body: 'export {}' });
    });
    await page.route(`${origin}/probe-dep`, route => {
        visits += 1;
        return route.fulfill({ contentType: 'text/html', body: html(visits) });
    });
}

async function loadDependencyProbe(page: Page, runtime: DesignRuntime) {
    const ready = page.locator('#root').getByText('ready').waitFor();
    const nav = page.goto(`${origin}/probe-dep`).catch(error => {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.includes('net::ERR_ABORTED') && !message.includes('interrupted')) throw error;
    });
    await runtime.during(Promise.all([nav, ready]));
}

test('a dependency that answers 504 once and then loads passes', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await answerDependency(page, [504, 200]);
    await loadDependencyProbe(page, runtime);
    await expect(page.locator('#root')).toHaveText('ready');
});

test('a dependency that answers 404 every time still fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await answerDependency(page, [404]);
    await expect(loadDependencyProbe(page, runtime)).rejects.toThrow(`board script ${origin}${depPath} failed to load: HTTP 404`);
});

test('a dependency that answers 504 every time still fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    let hits = 0;
    await page.route(`**${depPath}*`, route => { hits += 1; return route.fulfill({ status: 504, contentType: 'text/plain', body: 'Outdated Optimize Dep' }); });
    await page.route(`${origin}/probe-dep`, route => route.fulfill({ contentType: 'text/html', body: depProbe() }));
    await expect(loadDependencyProbe(page, runtime)).rejects.toThrow(`board script ${origin}${depPath} failed to load: HTTP 504`);
    expect(hits, 'a single outdated dependency response must not fail the render').toBeGreaterThan(1);
});

test('a 504 from a script outside the dependency cache still fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    const script = `${origin}/src/editor-probe.ts`;
    await page.route(script, route => route.fulfill({ status: 504, contentType: 'text/plain', body: 'unavailable' }));
    await page.route(`${origin}/probe-other`, route => route.fulfill({ contentType: 'text/html', body: `<!doctype html><script type="module" src="${script}"></script>` }));
    const navigation = page.goto(`${origin}/probe-other`).catch(() => {});
    await expect(runtime.failed).rejects.toThrow(`board script ${script} failed to load: HTTP 504`);
    await navigation;
});

test('a dependency that answers 504 again under another version fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await answerDependency(page, [504, 504, 200], visit => depProbe(`?v=${visit}`));
    await expect(loadDependencyProbe(page, runtime)).rejects.toThrow(`board script ${origin}${depPath}?v=2 failed to load: HTTP 504`);
});

test('a dependency that answers 504 with no reload after it fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await answerDependency(page, [504], () => `<!doctype html><div id="root"></div><script type="module">await import('${depPath}').catch(() => {}); document.querySelector('#root').textContent = 'ready';</script>`);
    await expect(loadDependencyProbe(page, runtime)).rejects.toThrow(`board script ${origin}${depPath} failed to load: HTTP 504`);
});

test('a script in flight when the reload starts passes', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    const aborted: string[] = [];
    page.on('requestfailed', request => aborted.push(request.url()));
    await page.route(`${origin}/slow.js`, () => {});
    await answerDependency(page, [504, 200], visit => visit === 1 ? `${depProbe()}<script async src="/slow.js"></script>` : depProbe());
    await loadDependencyProbe(page, runtime);
    expect(aborted).toContain(`${origin}/slow.js`);
});

test('a script aborted after the reload fails the render', async ({ page }) => {
    const runtime = await useDesignRuntime(page, origin);
    await page.route(`${origin}/late.js`, route => route.abort('aborted'));
    await answerDependency(page, [504, 200], visit => visit === 1 ? depProbe() : `${depProbe()}<script src="/late.js"></script>`);
    await expect(loadDependencyProbe(page, runtime)).rejects.toThrow(`board script ${origin}/late.js failed to load: net::ERR_ABORTED`);
});
