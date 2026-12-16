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
