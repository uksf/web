import { expect, test } from '@playwright/test';
import { apiUrl, mockApi } from '../mock-api';
import { now } from './fixtures';
import { opsData, opsHandlers } from './handlers';

for (const path of ['/operations/campaigns', '/operations/campaigns/c-kestrel', '/operations/campaigns/c-kestrel/edit', '/operations/missions']) {
    test(`${path} asks for campaign missions without their WARNO text`, async ({ page }) => {
        const asked: string[] = [];
        page.on('request', request => { if (request.url().startsWith(`${apiUrl}/campaigns/c-kestrel/missions`)) asked.push(request.url()); });
        await page.clock.setFixedTime(now);
        await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData(), []) });
        await page.goto(path);
        await expect.poll(() => asked.length).toBeGreaterThan(0);
        expect([...new Set(asked)]).toEqual([`${apiUrl}/campaigns/c-kestrel/missions?summary=true`]);
    });
}
