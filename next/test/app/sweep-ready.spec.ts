import { expect, test, type Page } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { groupFindings, unexplained, type Finding } from './sweep-known';
import { routeMarkerShown } from './sweep-ready';
import { sweepRoutes } from './sweep-routes';
import { sweepHandlers } from './sweep-fixtures';

async function open(page: Page, path: string) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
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
