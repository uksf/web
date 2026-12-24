import { expect, test } from '@playwright/test';
import { adminApi, apiError, route } from './admin-mocks';
import { emptyHistory, resourceEvents, resourceRuns, resourcesLive, runSummaries } from './resource-fixtures';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

type Reply = Parameters<typeof route>[3];
const open = async (page: Parameters<typeof adminApi>[0], summary: Reply = runSummaries) => {
    const mock = await adminApi(page, recorder => [
        route(recorder, 'get', '/resources/live', resourcesLive),
        route(recorder, 'get', '/resources/runs', resourceRuns),
        route(recorder, 'get', '/resources/runs/summary', summary),
        route(recorder, 'get', '/resources/history', emptyHistory),
        route(recorder, 'get', '/resources/events', resourceEvents)
    ]);
    await page.goto('/admin/resources');
    await page.getByRole('button', { name: 'Op summary' }).click();
    return mock;
};

const rowTexts = (page: Parameters<typeof adminApi>[0]) => page.getByTestId('op-summary-row').evaluateAll(rows => rows.map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent)));

test('the op summary lists each run with peak players and average load, and a pending run has no figures', async ({ page }) => {
    const { recorder } = await open(page);
    await expect(page.getByTestId('op-summary-row')).toHaveCount(3);
    expect(await rowTexts(page)).toEqual([
        ['12 DecIron Wake 2', 'Summary pending…', 'arrow_forwardOpen'],
        ['5 DecIron Wake 1', '3 h 42 min', '31', '61%', '9 min', '2 red 0 amber', 'arrow_forwardOpen'],
        ['28 Novtraining', '2 h 15 minPartial', '12', '48%', '–', '–', 'arrow_forwardOpen']
    ]);
    await expect(page.locator('.cmp4 > div')).toHaveText(['Peak players31Last run: 12 on average', 'Host load, average61%13 points above the last run', 'Time above 90% load9 minNo earlier figure to compare']);
    expect(recorder.find('GET', '/resources/runs/summary')).toHaveLength(1);
});

const settled = (runId: string, busyHostCpuSeconds: number) => ({ ...runSummaries[1], runId, busyHostCpuSeconds });
for (const [name, summaries, note, highlighted] of [
    ['a rise', [settled('run-05', 540), settled('run-04', 120)], '2 min on average before', true],
    ['a fall', [settled('run-05', 120), settled('run-04', 540)], '9 min on average before', false],
    ['a first run', [settled('run-05', 540)], 'No earlier runs', false]
] as const) {
    test(`time above 90% load compares ${name} with earlier runs`, async ({ page }) => {
        await open(page, [...summaries]);
        const text = page.locator('.cmp4 > div').nth(2).locator('span');
        await expect(text).toHaveText(note);
        await expect(text).toHaveClass(highlighted ? 'up' : '');
    });
}

test('opening a run from the op summary loads that run', async ({ page }) => {
    const { recorder } = await open(page);
    await page.getByTestId('op-summary-row').nth(1).getByRole('button', { name: 'Open' }).click();
    await expect(page.getByTestId('op-summary')).toHaveCount(0);
    await expect.poll(() => recorder.find('GET', '/resources/history').map(call => call.query.from)).toEqual(['2026-12-05T18:58:00.000Z']);
});

test('a failed op summary shows the error state', async ({ page }) => {
    await open(page, () => apiError('Summary store offline', 500));
    await expect(page.getByTestId('op-summary')).toContainText('The op summary did not load');
    await expect(page.getByTestId('op-summary')).toContainText('Summary store offline');
});
