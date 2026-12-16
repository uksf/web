import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { opsData, opsHandlers, type Sent } from './handlers';

for (const zone of ['Europe/London', 'America/Los_Angeles']) {
    test.describe(zone, () => {
        test.use({ timezoneId: zone });
        for (const [now, expected] of [
            ['2026-01-10T18:59:00Z', '2026-01-10T19:00:00.000Z'],
            ['2026-01-10T19:00:00Z', '2026-01-17T19:00:00.000Z'],
            ['2026-07-11T17:59:00Z', '2026-07-11T18:00:00.000Z'],
            ['2026-07-11T18:00:00Z', '2026-07-18T18:00:00.000Z']
        ]) {
            test(`default after ${now}`, async ({ page }) => {
                const sent: Sent[] = [];
                await page.clock.setFixedTime(new Date(now));
                await mockApi(page, { role: 'admin', extra: opsHandlers(opsData(), sent) });
                await page.goto('/operations/campaigns/c-kestrel/operations/o-iron/missions/new');
                await page.getByLabel('Title').fill('Timezone test');
                await page.getByRole('button', { name: 'Create' }).click();
                await expect.poll(() => sent.find(item => item.method === 'POST')?.body).toMatchObject({ scheduledTime: expected });
            });
        }
    });
}
