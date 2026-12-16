import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { liveIronWake2, liveNow, scheduleHandlers } from './home-fixtures';

const training = { id: 's1', name: 'Training server', status: { running: true, startedAt: '2026-11-07T19:30:00Z', mission: 'CQB refresher', map: 'Altis', ao: null } };
const main = { id: 's2', name: 'UKSF Main server', status: { running: true, startedAt: '2026-11-07T19:30:00Z', mission: 'kr_iron_wake_2', map: 'Altis', ao: null } };

for (const [order, servers] of [['training then main', [training, main]], ['main then training', [main, training]]] as const) {
    test(`server order ${order} shows the launched main op in the hero and live banner`, async ({ page }) => {
        await page.clock.setFixedTime(liveNow);
        const { calls } = await mockApi(page, {
            role: 'admin',
            extra: [http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers })), ...scheduleHandlers([{ ...liveIronWake2, launchedServerId: 's2' }])]
        });
        await page.goto('/home');
        await expect.poll(() => calls, 'gameservers was not requested').toContain('GET /gameservers');
        const banner = page.getByRole('region', { name: 'Live operation' });
        await expect(banner).toContainText('Iron Wake 2 is live');
        await expect(banner).not.toContainText('CQB refresher');
        await expect(page.getByTestId('hero').locator('h1')).toHaveText('Iron Wake 2');
        await expect(page.getByTestId('hero')).not.toContainText('CQB refresher');
    });
}
