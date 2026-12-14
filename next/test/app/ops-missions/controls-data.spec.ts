import { expect, test, type Page } from '@playwright/test';
import { auditControls, horizontalOverflow, type ControlProblem } from '../control-audit';
import { mockApi, type Role } from '../mock-api';
import { now } from './fixtures';
import { opsData, opsHandlers } from './handlers';

const kestrel = '/operations/campaigns/c-kestrel';
const iron = `${kestrel}/operations/o-iron`;
const iw3 = `${iron}/missions/m-iw3`;
const memberPaths = ['/operations/campaigns', kestrel, '/operations/campaigns/c-hollow', iron, iw3, `${iw3}/warno`, `${iw3}/intel/i-anvil`, `${kestrel}/intel/i-area`, '/operations/aar?session=s-1'];
const adminPaths = [...memberPaths, '/operations/campaigns/new', `${kestrel}/edit`, `${kestrel}/operations/new`, `${iron}/edit`, `${iron}/missions/new`, `${iw3}/edit`, `${iw3}/intel/new`, `${iw3}/intel/i-anvil/edit`, '/operations/missions', '/operations/missions?group=map', '/operations/missions?view=archived'];
const widths = [320, 375, 768, 1024, 1280, 1920];

async function check(page: Page, role: Role, paths: string[]) {
    await page.clock.setFixedTime(now);
    await page.route('https://aar.uk-sf.co.uk/**', route => route.fulfill({ contentType: 'text/html', body: '<body>replay</body>' }));
    await mockApi(page, { role, notifications: [], extra: opsHandlers(opsData()) });
    const found: { at: string; problems: ControlProblem[] }[] = [];
    for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of paths) {
            await page.goto(path);
            await page.locator('#ops-root').waitFor();
            await page.waitForLoadState('networkidle');
            const problems = await auditControls(page);
            const overflow = await horizontalOverflow(page);
            if (overflow > 0) problems.push({ tag: 'html', className: '', text: '', reason: `horizontal overflow ${overflow}px` });
            if (problems.length) found.push({ at: `${width} ${path}`, problems });
        }
    }
    expect(found).toEqual([]);
}

test('ops-missions pages with data have only real controls and no overflow as a member', async ({ page }) => {
    test.setTimeout(240_000);
    await check(page, 'member', memberPaths);
});

test('ops-missions pages with data have only real controls and no overflow as an admin', async ({ page }) => {
    test.setTimeout(480_000);
    await check(page, 'admin', adminPaths);
});
