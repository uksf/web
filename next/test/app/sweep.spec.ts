import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { apiUrl, mockApi } from './mock-api';
import { groupFindings, knownFindings, unexplained, type Finding, type FindingGroup } from './sweep-known';
import { controlProblems } from './sweep-measure';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';
import { sweepHandlers } from './sweep-fixtures';
import { homeNow } from './home/home-fixtures';

const sizes = [
    { name: '1440x900', width: 1440, height: 900 },
    { name: '1366x768', width: 1366, height: 768 },
    { name: '375x812', width: 375, height: 812 }
];

test('every route has page text to look for and every known finding names a swept route', () => {
    const routes = sweepRoutes();
    expect(routes.filter(route => !route.text).map(route => route.pattern), 'routes without a marker in sweep-routes.ts').toEqual([]);
    const swept = routes.map(route => route.path);
    expect(knownFindings.filter(entry => !swept.includes(entry.route)).map(entry => `${entry.id} ${entry.route}`), 'known findings for a route that is gone').toEqual([]);
});

test.describe.configure({ mode: 'parallel' });

const localHosts = ['127.0.0.1', 'localhost'];

function aarFrameRefusedBecauseLocalOriginIsNotInFrameAncestors(pageUrl: string, text: string): boolean {
    return localHosts.includes(new URL(pageUrl).hostname) && text.startsWith("Framing 'https://aar.uk-sf.co.uk/' violates") && text.includes('frame-ancestors');
}

function record(route: string, viewport: string, groups: FindingGroup[]) {
    const folder = process.env.SWEEP_RECORD!;
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${route.replace(/\W+/g, '_')}-${viewport}.json`), JSON.stringify({ route, viewport, groups }));
}

for (const route of sweepRoutes()) {
    for (const size of sizes) {
        test(`${route.path} at ${size.name}`, async ({ page }) => {
            test.setTimeout(90_000);
            const unmatched: string[] = [];
            const consoleErrors: string[] = [];
            page.on('response', response => {
                if (response.status() === 404 && response.url().startsWith(apiUrl)) unmatched.push(response.url());
            });
            page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource') && !aarFrameRefusedBecauseLocalOriginIsNotInFrameAncestors(page.url(), message.text())) consoleErrors.push(message.text()); });
            page.on('pageerror', error => consoleErrors.push(error.message));
            await page.setViewportSize({ width: size.width, height: size.height });
            await page.clock.setFixedTime(homeNow);
            await mockApi(page, { role: route.role, extra: sweepHandlers() });
            await page.route('https://aar.uk-sf.co.uk/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>AAR</title>' }));
            await page.goto(route.path);
            await page.locator('#main').waitFor();
            await page.waitForLoadState('networkidle');
            const textShown = await routeMarkerShown(page, route.text);
            const findings: Finding[] = [];
            if (!textShown) findings.push({ invariant: 'text', selector: route.text, value: 0, detail: `"${route.text}" is not shown in the page body` });
            const pathname = new URL(page.url()).pathname;
            if (pathname !== route.expectPath) findings.push({ invariant: 'url', selector: pathname, value: 0, detail: `${route.path} ended at ${pathname}, expected ${route.expectPath}` });
            findings.push(...await page.evaluate(controlProblems));
            for (const url of unmatched) findings.push({ invariant: 'unmatched', selector: new URL(url).pathname, value: 0, detail: `unmatched ${url}` });
            for (const error of consoleErrors) findings.push({ invariant: 'console', selector: error.slice(0, 80), value: 0, detail: error });
            const groups = groupFindings(findings);
            if (process.env.SWEEP_RECORD) return record(route.path, size.name, groups);
            const failures = unexplained(route.path, size.name, groups);
            expect(failures, failures.join('\n')).toEqual([]);
        });
    }
}
