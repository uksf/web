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

function depProbe(query = '') {
    return `<!doctype html><div id="root"></div><script type="module">try { await import('${depPath}${query}'); document.querySelector('#root').textContent = 'ready'; } catch { location.reload(); }</script>`;
}

async function sweepDependency(page: Page, statuses: number[], html: (visit: number) => string = () => depProbe(), afterReady = async () => {}) {
    let hits = 0;
    let visits = 0;
    await page.route(`${depUrl}*`, route => {
        const status = statuses[Math.min(hits, statuses.length - 1)];
        hits += 1;
        if (status >= 400) return route.fulfill({ status, contentType: 'text/plain', body: status === 504 ? 'Outdated Optimize Dep' : 'missing' });
        return route.fulfill({ contentType: 'text/javascript', body: 'export {}' });
    });
    await page.route(`${site}/`, route => {
        visits += 1;
        return route.fulfill({ contentType: 'text/html', body: html(visits) });
    });
    const found = watchPage(page, []);
    const ready = page.locator('#root').getByText('ready').waitFor();
    const nav = page.goto(`${site}/`).catch(error => {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.includes('net::ERR_ABORTED') && !message.includes('interrupted')) throw error;
    });
    await Promise.all([nav, ready]);
    await afterReady();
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

test('a dependency that answers 504 again after the reload is a finding', async ({ page }) => {
    expect(await sweepDependency(page, [504, 504, 200])).toContain(`request: GET ${depUrl} failed: HTTP 504`);
});

test('a dependency that answers 504 again under another version is a finding', async ({ page }) => {
    const found = await sweepDependency(page, [504, 504, 200], visit => depProbe(`?v=${visit}`));
    expect(found).toContain(`request: GET ${depUrl}?v=2 failed: HTTP 504`);
});

test('a dependency that answers 504 with no reload after it is a finding', async ({ page }) => {
    const found = await sweepDependency(page, [504], () => `<!doctype html><div id="root"></div><script type="module">await import('${depPath}').catch(() => {}); document.querySelector('#root').textContent = 'ready';</script>`);
    expect(found).toContain(`request: GET ${depUrl} failed: HTTP 504`);
});

test('a script outside the dependency folder that answers 504 once is a finding', async ({ page }) => {
    await page.route(`${site}/src/main.js`, route => route.fulfill({ status: 504 }));
    expect(await sweepDependency(page, [504, 200], visit => visit === 1 ? depProbe() : `${depProbe()}<script src="/src/main.js"></script>`)).toContain(`request: GET ${site}/src/main.js failed: HTTP 504`);
});

async function abortedFetch(page: Page) {
    await page.route(`${site}/api/data`, () => {});
    const sent = page.waitForRequest(`${site}/api/data`);
    await page.evaluate(() => {
        const controller = new AbortController();
        Object.assign(window, { stop: () => controller.abort() });
        fetch('/api/data', { signal: controller.signal }).catch(() => {});
    });
    await sent;
    const failed = page.waitForEvent('requestfailed');
    await page.evaluate(() => (window as unknown as { stop: () => void }).stop());
    await failed;
}

test('a request aborted after the reload is a finding', async ({ page }) => {
    expect(await sweepDependency(page, [504, 200], () => depProbe(), () => abortedFetch(page))).toEqual([`request: GET ${site}/api/data failed: net::ERR_ABORTED`]);
});

test('a request in flight and an error logged before the reload are not findings', async ({ page }) => {
    const aborted: string[] = [];
    page.on('requestfailed', request => aborted.push(request.url()));
    await page.route(`${site}/slow.png`, () => {});
    expect(await sweepDependency(page, [504, 200], visit => visit === 1 ? `${depProbe()}<img src="/slow.png"><script>console.error('module failed')</script>` : depProbe())).toEqual([]);
    expect(aborted).toContain(`${site}/slow.png`);
});

test('findings stay when another page replaces the one with the outdated dependency', async ({ page }) => {
    await page.route(`${site}/other`, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root">ready</div>' }));
    const found = await sweepDependency(page, [504], () => `<!doctype html><script type="module">await import('${depPath}').catch(() => {}); location.href = '/other';</script>`);
    expect(found).toContain(`request: GET ${depUrl} failed: HTTP 504`);
});

test('a change of address inside the page does not end its document', async ({ page }) => {
    const found = await sweepDependency(page, [504], () => `<!doctype html><div id="root"></div><script type="module">await import('${depPath}').catch(() => {}); history.pushState(null, '', '/moved'); history.pushState(null, '', '/'); document.querySelector('#root').textContent = 'ready';</script>`);
    expect(found).toContain(`request: GET ${depUrl} failed: HTTP 504`);
});
