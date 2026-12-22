import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { homeNow } from './home/home-fixtures';
import { apiUrl, mockApi } from './mock-api';
import { groupFindings, unexplained, type Finding } from './sweep-known';
import { bodyHasMarker, routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';
import { sweepHandlers } from './sweep-fixtures';

async function open(page: Page, path: string, extra: RequestHandler[] = []) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role: 'admin', extra: [...extra, ...sweepHandlers()] });
    await page.goto(path);
    await page.locator('#main').waitFor();
}

async function withholdBody(page: Page) {
    await page.locator('#main .modpack.mpk').evaluate(root => {
        for (const child of [...root.children]) {
            if (child.classList.contains('ph') || child.classList.contains('p1tabs')) continue;
            child.remove();
        }
    });
}

function textVerdict(route: string, marker: string, shown: boolean) {
    const findings: Finding[] = shown ? [] : [{ invariant: 'text', selector: marker, value: 0, detail: `"${marker}" is not shown in the page body` }];
    return unexplained(route, '1440x900', groupFindings(findings), []);
}

for (const pattern of ['/modpack/builds-dev', '/modpack/builds-rc']) {
    const route = sweepRoutes().find(item => item.pattern === pattern)!;

    test(`${pattern} fails when navigation remains and the body is withheld`, async ({ page }) => {
        await open(page, route.path);
        await withholdBody(page);
        const shown = await routeMarkerShown(page, route.text);
        const failures = textVerdict(route.path, route.text, shown);
        expect(failures.join('\n'), `${pattern} accepted marker "${route.text}" from navigation`).toContain(route.text);
    });

    test(`${pattern} passes when its fixture body renders`, async ({ page }) => {
        await open(page, route.path);
        const shown = await routeMarkerShown(page, route.text);
        expect(textVerdict(route.path, route.text, shown), `${pattern} marker "${route.text}" was not in the body`).toEqual([]);
    });
}

const shellRequests = ['/accounts', '/auth/refresh', '/version', '/notifications'];
const pageDataFails = http.get(`${apiUrl}/*`, ({ request }) => shellRequests.includes(new URL(request.url).pathname) ? undefined : HttpResponse.json({ error: 'withheld', statusCode: 400 }, { status: 400 }));
const markerOf = (pattern: string) => sweepRoutes().find(item => item.pattern === pattern)!;

for (const pattern of ['/recruitment', '/information', '/information/docs', '/operations/campaigns/:campaignId/intel/new', '/operations/campaigns/:campaignId/operations/:operationId/intel/new', '/operations/campaigns/:campaignId/operations/:operationId/missions/:missionId/intel/new']) {
    test(`${pattern} passes when its page data loads`, async ({ page }) => {
        const { path, text } = markerOf(pattern);
        await open(page, path);
        expect(await routeMarkerShown(page, text), `${pattern} marker "${text}" was not in the body`).toBe(true);
    });

    test(`${pattern} fails when only its heading renders`, async ({ page }) => {
        const { path, text } = markerOf(pattern);
        await open(page, path, [pageDataFails]);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('#main')).not.toBeEmpty();
        expect(await page.evaluate(bodyHasMarker, text), `${pattern} accepted "${text}" with its page data withheld`).toBe(false);
    });
}

test('the member profile fails when another profile is shown', async ({ page }) => {
    const member = markerOf('/profile/:id');
    await open(page, '/profile/member-1');
    await page.getByRole('heading', { name: 'James Hartley' }).waitFor();
    expect(await page.evaluate(bodyHasMarker, member.text), `${member.path} accepted "${member.text}" on the page of James Hartley`).toBe(false);
});

for (const path of ['', '/qualifications', '/deployments']) {
    test(`an unknown account id is rejected at /accounts/:id${path}`, async ({ page }) => {
        await open(page, '/profile/member-2');
        const replies = await page.evaluate(async urls => Promise.all(urls.map(async url => (await fetch(url)).status)), ['member-2', 'nobody'].map(id => `${apiUrl}/accounts/${id}${path}`));
        expect(replies).toEqual([200, 404]);
    });
}

test('text inside an element that has no box of its own counts as shown', async ({ page }) => {
    await page.setContent('<main id="main"><div style="display:contents">Server is not running</div><p style="display:none">Hidden text</p></main>');
    expect([await page.evaluate(bodyHasMarker, 'Server is not running'), await page.evaluate(bodyHasMarker, 'Hidden text')]).toEqual([true, false]);
});

const cases = [
    { name: 'text in a zero-width clamped grid cell', shown: false, html: '<div style="display:grid;grid-template-columns:112px 56px 132px minmax(0,1fr);gap:16px;padding:0 16px;width:343px"><span>12:00</span><span>API</span><span>Errors</span><span style="min-width:0;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2">Server is not running</span></div>' },
    { name: 'text clipped by an overflow:hidden ancestor', shown: false, html: '<div style="height:20px;overflow:hidden"><div style="height:200px"></div><p>Server is not running</p></div>' },
    { name: 'text clipped sideways by an ancestor that scrolls only down', shown: false, html: '<div style="width:100px;height:100px;overflow-x:hidden;overflow-y:auto"><p style="margin-left:300px;width:200px">Server is not running</p></div>' },
    { name: 'text left of the document origin', shown: false, html: '<p style="position:absolute;left:-5000px">Server is not running</p>' },
    { name: 'text below the fold of a page that cannot scroll', shown: false, html: '<style>body{overflow:hidden}</style><div style="height:3000px"></div><p>Server is not running</p>' },
    { name: 'text under an opaque cover', shown: false, html: '<p>Server is not running</p><div style="position:fixed;inset:0;background:white"></div>' },
    { name: 'text below the fold in a scroll container', shown: true, html: '<div id="scroller" style="height:100px;overflow:auto"><div style="height:2000px"></div><p>Server is not running</p><div style="height:500px"></div></div>' },
    { name: 'text below the fold of the document', shown: true, html: '<div style="height:3000px"></div><p>Server is not running</p>' },
    { name: 'text in a display:contents parent', shown: true, html: '<div style="display:contents">Server is not running</div>' },
    { name: 'text in a link that stretches over its card', shown: true, html: '<style>a::after{content:"";position:absolute;inset:0}</style><div style="position:relative"><a href="/x"><b>Server is not running</b></a></div>' },
    { name: 'the visible start of a line that is cut off later', shown: true, html: `<p style="width:200px;overflow:hidden;white-space:nowrap">Server is not running ${'and more '.repeat(60)}</p>` }
];

for (const { name, shown, html } of cases) {
    test(`${name} is ${shown ? 'shown' : 'not shown'}`, async ({ page }) => {
        await page.setContent(`<!doctype html><main id="main">${html}</main>`);
        expect(await page.evaluate(bodyHasMarker, 'Server is not running'), name).toBe(shown);
    });
}

test('the check for shown text leaves every scroll position as it was', async ({ page }) => {
    await page.setContent('<!doctype html><main id="main"><div style="height:3000px"></div><div id="scroller" style="height:100px;overflow:auto;scroll-behavior:smooth"><div style="height:2000px"></div><p>Server is not running</p></div></main>');
    await page.evaluate(() => {
        window.scrollTo(0, 40);
        document.querySelector('#scroller')!.scrollTo({ top: 30, behavior: 'instant' });
    });
    expect(await page.evaluate(bodyHasMarker, 'Server is not running')).toBe(true);
    expect(await page.evaluate(() => [window.scrollY, document.querySelector('#scroller')!.scrollTop])).toEqual([40, 30]);
});

test('a frame off the left edge of the document is not shown', async ({ page }) => {
    await page.setContent('<!doctype html><main id="main"><iframe title="Replays" style="position:absolute;left:-5000px"></iframe></main>');
    expect(await page.evaluate(bodyHasMarker, 'Replays')).toBe(false);
});
