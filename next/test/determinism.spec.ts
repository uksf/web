import { test, expect } from '@playwright/test';
import { renderPage } from './render';

const boards = [
    ['Home-1-Home', 1440, 1388],
    ['Admin-1-Audit', 1440, 1100],
    ['Ops-01-Campaigns', 1440, 1300],
    ['Mobile-12-Phone-Home', 375, 1964],
    ['Mobile-116-Tablet-Home', 768, 2190],
    ['W-Apply-7-Submitted-fix', 1024, 1200],
] as const;

for (const [name, width, height] of boards) {
    test(`${name} is deterministic`, async ({ browser }) => {
        const path = `/design/originals/screens/${name}.dc.html`;
        const first = await renderPage(browser, path, width, height);
        const a = await first.page.screenshot({ animations: 'disabled' });
        await first.context.close();
        const second = await renderPage(browser, path, width, height);
        const b = await second.page.screenshot({ animations: 'disabled' });
        await second.context.close();
        expect(a.equals(b)).toBe(true);
    });
}
