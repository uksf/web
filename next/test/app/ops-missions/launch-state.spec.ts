import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { missions, now } from './fixtures';
import { opsData, opsHandlers, type Sent } from './handlers';

const iron = '/operations/campaigns/c-kestrel/operations/o-iron';
const iw3 = `${iron}/missions/m-iw3`;
const launched = missions.map(dto => dto.mission.id === 'm-iw3' ? { ...dto, mission: { ...dto.mission, launchedAt: '2026-12-12T18:55:00Z' } } : dto);

test('a launched auto-launch mission no longer promises to launch by itself', async ({ page }) => {
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData({ missions: launched })) });
    await page.goto(iw3);
    await expect(page.getByText(/Launched/).first()).toBeVisible();
    await expect(page.getByText(/Launches by itself/)).toHaveCount(0);
    await page.goto(iron);
    await expect(page.getByTestId('mission-tile').first()).toBeVisible();
    const tile = page.getByTestId('mission-tile').filter({ hasText: 'Iron Wake 3' });
    await expect(tile).toBeVisible();
    await expect(tile.locator('[title^="Launches by itself"]')).toHaveCount(0);
});

test('a launched next mission does not promise to launch on the campaign card', async ({ page }) => {
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData({ missions: launched })) });
    await page.goto('/operations/campaigns/c-kestrel');
    const card = page.getByTestId('next-mission');
    await expect(card).toContainText('Iron Wake 3');
    await expect(card.getByText(/Launches by itself/)).toHaveCount(0);
});

for (const width of [375, 1200]) {
    test(`an auto-launch mission launches now after confirmation at ${width}px`, async ({ page }) => {
        const sent: Sent[] = [];
        await page.setViewportSize({ width, height: 800 });
        await page.clock.setFixedTime(now);
        await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData(), sent) });
        await page.goto(iw3);
        await page.getByRole('button', { name: 'Launch now' }).click();
        const dialog = page.getByRole('dialog', { name: 'Launch Iron Wake 3 now?' });
        await expect(dialog).toContainText('It launches by itself at 19:00');
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(dialog).toHaveCount(0);
        expect(sent.some(item => item.path.endsWith('/launch'))).toBe(false);
        await page.getByRole('button', { name: 'Launch now' }).click();
        await page.getByRole('dialog', { name: 'Launch Iron Wake 3 now?' }).getByRole('button', { name: 'Launch', exact: true }).click();
        await expect.poll(() => sent.some(item => item.method === 'POST' && item.path.endsWith('/missions/m-iw3/launch'))).toBe(true);
    });
}
