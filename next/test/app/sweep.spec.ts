import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { mockApi } from './mock-api';
import { groupFindings, knownFindings, unexplained, type Finding, type FindingGroup } from './sweep-known';
import { controlProblems } from './sweep-measure';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';
import { watchPage } from './sweep-watch';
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

function record(route: string, viewport: string, groups: FindingGroup[]) {
    const folder = process.env.SWEEP_RECORD!;
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${route.replace(/\W+/g, '_')}-${viewport}.json`), JSON.stringify({ route, viewport, groups }));
}

for (const route of sweepRoutes()) {
    for (const size of sizes) {
        test(`${route.path} at ${size.name}`, async ({ page }) => {
            test.setTimeout(90_000);
            const watched = watchPage(page, []);
            await page.setViewportSize({ width: size.width, height: size.height });
            await page.clock.setFixedTime(homeNow);
            await mockApi(page, { role: route.role, extra: sweepHandlers() });
            await page.route('https://aar.uk-sf.co.uk/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>AAR</title>' }));
            try {
                await page.goto(route.path);
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                if (!message.includes('net::ERR_ABORTED') && !message.includes('interrupted')) throw error;
            }
            await page.locator('#main').waitFor();
            await page.waitForLoadState('networkidle');
            const textShown = await routeMarkerShown(page, route.text);
            const findings: Finding[] = [];
            if (!textShown) findings.push({ invariant: 'text', selector: route.text, value: 0, detail: `"${route.text}" is not shown in the page body` });
            const pathname = new URL(page.url()).pathname;
            if (pathname !== route.expectPath) findings.push({ invariant: 'url', selector: pathname, value: 0, detail: `${route.path} ended at ${pathname}, expected ${route.expectPath}` });
            findings.push(...await page.evaluate(controlProblems));
            findings.push(...watched());
            const groups = groupFindings(findings);
            if (process.env.SWEEP_RECORD) return record(route.path, size.name, groups);
            const failures = unexplained(route.path, size.name, groups);
            expect(failures, failures.join('\n')).toEqual([]);
        });
    }
}
