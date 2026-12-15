import { expect, test, type Page } from '@playwright/test';
import { mockApi } from '../mock-api';
import { missions, now } from './fixtures';
import { opsData, opsHandlers } from './handlers';

const northSpear = {
    mission: {
        id: 'm-ns1', operationId: 'o-iron', title: 'North Spear 1', scheduledTime: '2026-12-06T19:00:00Z', serverId: 's-main',
        missionName: 'kr_iron_wake_1.Chernarus.pbo', warno: '', status: 0, autoLaunch: true, sessionId: null, launchedAt: null
    },
    missionFileState: 1,
    serverName: 'Main'
};

async function open(page: Page, path: string) {
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData({ missions: [...missions, northSpear] })) });
    await page.goto(path);
}

test('a past mission that never launched is past, not scheduled, and is not the next mission', async ({ page }) => {
    await open(page, '/operations/campaigns/c-kestrel');
    await expect(page.getByTestId('next-mission')).toContainText('Iron Wake 3');
    await expect(page.getByTestId('next-mission')).not.toContainText('North Spear 1');
    await page.goto('/operations/campaigns/c-kestrel/operations/o-iron');
    const tile = page.getByTestId('mission-tile').filter({ hasText: 'North Spear 1' });
    await expect(tile).toContainText('Past');
    await expect(tile).not.toContainText('Scheduled');
    await expect(tile).not.toContainText('Next');
    await expect(page.getByTestId('mission-tile').filter({ hasText: 'Iron Wake 3' })).toContainText('Next');
    await page.goto('/operations/missions');
    const row = page.getByTestId('file-row').filter({ hasText: 'kr_iron_wake_1' });
    await expect(row).not.toContainText('Scheduled');
    await expect(row).toContainText('Iron Wake 1');
});
