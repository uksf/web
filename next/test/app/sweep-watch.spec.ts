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
