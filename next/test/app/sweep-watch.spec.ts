import { expect, test, type Page } from '@playwright/test';
import { apiUrl } from './mock-api';
import { watchPage, type ExpectedFailure } from './sweep-watch';

const site = 'http://sweep.test';

async function problems(page: Page, body: string, expected: ExpectedFailure[] = []) {
    await page.route(`${site}/`, route => route.fulfill({ contentType: 'text/html', body: `<!doctype html><title>probe</title>${body}` }));
    await page.route(`${site}/missing.png`, route => route.fulfill({ status: 404 }));
    await page.route(`${site}/fallback.png`, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>app</title>' }));
    await page.route(`${site}/broken.css`, route => route.abort('connectionrefused'));
    await page.route(`${apiUrl}/**`, route => route.fulfill({ status: Number(new URL(route.request().url()).pathname.slice(1)), headers: { 'access-control-allow-origin': '*' } }));
    const found = watchPage(page, expected);
    await page.goto(`${site}/`);
    await page.waitForLoadState('networkidle');
    return found().map(item => `${item.invariant}: ${item.detail}`);
}

const cases = [
    { name: 'a missing local image', body: '<img src="/missing.png">', detail: `request: GET ${site}/missing.png failed: HTTP 404` },
    { name: 'the app page served for an image', body: '<img src="/fallback.png">', detail: `request: GET ${site}/fallback.png failed: HTML page served for image` },
    { name: 'an API HTTP 500', body: `<script>fetch('${apiUrl}/500').then(reply => reply.text())</script>`, detail: `request: GET ${apiUrl}/500 failed: HTTP 500` },
    { name: 'an API HTTP 404', body: `<script>fetch('${apiUrl}/404').then(reply => reply.text())</script>`, detail: `request: GET ${apiUrl}/404 failed: HTTP 404` },
    { name: 'a stylesheet that cannot connect', body: '<link rel="stylesheet" href="/broken.css">', detail: `request: GET ${site}/broken.css failed: net::ERR_CONNECTION_REFUSED` }
];

for (const { name, body, detail } of cases) {
    test(`${name} is a finding with its URL and reason`, async ({ page }) => {
        expect(await problems(page, body)).toEqual([detail]);
    });
}

test('only the listed URL and reason are expected', async ({ page }) => {
    const body = `<script>for (const status of [401, 403]) fetch('${apiUrl}/' + status).then(reply => reply.text())</script>`;
    expect(await problems(page, body, [{ url: `${apiUrl}/401`, reason: 'HTTP 401' }, { url: `${apiUrl}/403`, reason: 'HTTP 401' }])).toEqual([`request: GET ${apiUrl}/403 failed: HTTP 403`]);
});

const depPath = '/node_modules/.vite/deps/react-dom_client.js';
const depUrl = `${site}${depPath}`;

function depProbe() {
    return `<!doctype html><div id="root"></div><script type="module">try { await import('${depPath}'); document.querySelector('#root').textContent = 'ready'; } catch { location.reload(); }</script>`;
}

async function sweepDependency(page: Page, statuses: number[]) {
    let hits = 0;
    await page.route(`${depUrl}*`, route => {
        const status = statuses[Math.min(hits, statuses.length - 1)];
        hits += 1;
        if (status >= 400) return route.fulfill({ status, contentType: 'text/plain', body: status === 504 ? 'Outdated Optimize Dep' : 'missing' });
        return route.fulfill({ contentType: 'text/javascript', body: 'export {}' });
    });
    await page.route(`${site}/`, route => route.fulfill({ contentType: 'text/html', body: depProbe() }));
    const found = watchPage(page, []);
    const ready = page.locator('#root').getByText('ready').waitFor();
    const nav = page.goto(`${site}/`).catch(error => {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.includes('net::ERR_ABORTED') && !message.includes('interrupted')) throw error;
    });
    await Promise.all([nav, ready]);
    return found().map(item => `${item.invariant}: ${item.detail}`);
}

test('a dependency that answers 504 once and then loads is not a finding', async ({ page }) => {
    expect(await sweepDependency(page, [504, 200])).toEqual([]);
});

test('a dependency that answers 404 every time is still a finding', async ({ page }) => {
    let hits = 0;
    await page.route(`${depUrl}*`, route => { hits += 1; return route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' }); });
    await page.route(`${site}/`, route => route.fulfill({ contentType: 'text/html', body: `<script type="module">import('${depPath}').catch(() => {});</script>` }));
    const found = watchPage(page, []);
    await page.goto(`${site}/`);
    await expect.poll(() => hits).toBeGreaterThan(0);
    expect(found().map(item => item.detail)).toContain(`GET ${depUrl} failed: HTTP 404`);
});

test('a dependency that answers 504 every time is still a finding', async ({ page }) => {
    let hits = 0;
    const first = page.waitForResponse(response => response.url() === depUrl && response.status() === 504);
    const found = watchPage(page, []);
    await page.route(`${depUrl}`, route => {
        hits += 1;
        return route.fulfill({ status: 504, contentType: 'text/plain', body: 'Outdated Optimize Dep' });
    });
    await page.route(`${site}/`, route => route.fulfill({ contentType: 'text/html', body: depProbe() }));
    const nav = page.goto(`${site}/`).catch(error => {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.includes('net::ERR_ABORTED') && !message.includes('interrupted')) throw error;
    });
    await first;
    expect(found().map(item => item.detail), 'one outdated dependency response is not a finding').not.toContain(`GET ${depUrl} failed: HTTP 504`);
    await expect.poll(() => hits).toBeGreaterThan(1);
    await nav;
    expect(found().map(item => item.detail)).toContain(`GET ${depUrl} failed: HTTP 504`);
});
