import { expect, test, type Page } from '@playwright/test';
import { mockApi } from '../mock-api';
import { currentLoas } from './fixtures';
import { personnelMocks } from './personnel-mocks';

const far = { ...currentLoas[0], id: 'far', name: 'Far.Member', start: '2027-04-05T00:00:00Z', end: '2027-04-11T22:59:59Z' };
const near = { ...currentLoas[0], id: 'near', name: 'Near.Member', start: '2027-01-01T00:00:00Z', end: '2027-01-06T23:59:59Z' };

async function open(page: Page, width: number) {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
    await mockApi(page, { role: 'admin', extra: personnelMocks({ current: [near], future: [far] }).handlers });
    await page.goto('/personnel/loas');
    const chart = page.getByTestId(width < 640 ? 'loa-strips' : 'loa-gantt');
    await expect(chart).toBeVisible();
    return { chart, offFar: chart.getByRole('button', { name: /^Show the LOA for Far\.Member/ }) };
}

for (const width of [1440, 768, 375]) {
    test(`an LOA beyond the chart shows its dates and can be brought into view at ${width}px`, async ({ page }) => {
        const { chart, offFar } = await open(page, width);
        await expect(offFar).toContainText('5');
        await offFar.click();
        await expect(offFar).toHaveCount(0);
        await expect(chart.getByRole('button', { name: /^Show the LOA for Near\.Member/ })).toBeVisible();
        await chart.getByRole('button', { name: 'Reset dates' }).click();
        await expect(offFar).toBeVisible();
    });

    test(`the later and earlier buttons reach the last LOA and come back at ${width}px`, async ({ page }) => {
        const { chart, offFar } = await open(page, width);
        const later = chart.getByRole('button', { name: 'Later dates' });
        for (let step = 0; step < 10 && await later.isEnabled(); step++) await later.click();
        await expect(later).toBeDisabled();
        await expect(offFar).toHaveCount(0);
        const earlier = chart.getByRole('button', { name: 'Earlier dates' });
        for (let step = 0; step < 10 && await earlier.isEnabled(); step++) await earlier.click();
        await expect(offFar).toBeVisible();
    });
}

test('dragging and sideways scrolling move the chart without opening a row', async ({ page }) => {
    const { chart, offFar } = await open(page, 1440);
    const track = (await chart.locator('.p4body .p4gt').first().boundingBox())!;
    const y = track.y + track.height / 2;
    await page.mouse.move(track.x + track.width - 200, y);
    await page.mouse.down();
    await page.mouse.move(track.x + 20, y, { steps: 5 });
    await page.mouse.up();
    await expect(chart.getByRole('button', { name: 'Reset dates' })).toBeEnabled();
    await expect(chart.locator('.loa-detail')).toHaveCount(0);
    await page.mouse.wheel(5000, 0);
    await expect(offFar).toHaveCount(0);
    await expect(chart.getByRole('button', { name: 'Later dates' })).toBeDisabled();
});
