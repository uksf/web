import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { recruiterOptions } from './rec-mock';

test('online checks show pending and unavailable instead of offline', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const { mock } = recruiterOptions();
    mock.extra = [
        http.get(`${apiUrl}/teamspeak/tom/onlineUserDetails`, async () => { await held; return new HttpResponse(null, { status: 503 }); }),
        http.get(`${apiUrl}/discord/tom/onlineUserDetails`, async () => { await held; return new HttpResponse(null, { status: 503 }); }),
        ...(mock.extra ?? [])
    ];
    await mockApi(page, mock);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/recruitment');
    const card = page.getByTestId('applicant-card').filter({ hasText: 'Tom Mercer' }).first();
    await expect(card).toContainText('Checking');
    release();
    await expect(card).toContainText('Unavailable');
    await page.goto('/recruitment/tom');
    await expect(page.getByTestId('contacts')).toContainText('TeamSpeak unavailable');
    await expect(page.getByTestId('contacts')).toContainText('Discord unavailable');
});

test('failed recruitment panels offer independent retries', async ({ page }) => {
    const { mock } = recruiterOptions({ lead: true });
    const failures = new Set(['recruiters', 'stats', 'funnel']);
    const response = (name: string, data: unknown) => {
        if (failures.delete(name)) return HttpResponse.json({ error: `${name} unavailable`, statusCode: 503 }, { status: 503 });
        return HttpResponse.json(data);
    };
    const { recruiters, stats, funnel } = await import('./rec-fixtures');
    mock.extra = [
        http.get(`${apiUrl}/recruitment/recruiters`, () => response('recruiters', recruiters)),
        http.get(`${apiUrl}/recruitment/stats`, () => response('stats', stats)),
        http.get(`${apiUrl}/application/analytics/funnel`, () => response('funnel', funnel)),
        ...(mock.extra ?? [])
    ];
    await mockApi(page, mock);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/recruitment');
    await expect(page.getByTestId('applicant-card').first()).toBeVisible();
    for (const name of ['recruiters', 'statistics', 'funnel']) {
        await expect(page.getByRole('alert').filter({ hasText: name })).toBeVisible();
        await page.getByRole('button', { name: `Retry ${name}` }).click();
    }
    await expect(page.getByTestId('statistics')).toContainText('Viewed the info page');
    await expect(page.getByTestId('activity')).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Filter by SR1' })).toBeVisible();
});
