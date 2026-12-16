import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { offlineServers, serversHandlers } from './servers-fixtures';

const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

test('unknown control state blocks controls and offers retry', async ({ page }) => {
    const calls: string[] = [];
    await mockApi(page, { role: 'member', claims: { [roleClaim]: ['SERVERS'] }, extra: [
        http.get(`${apiUrl}/gameservers/disabled`, () => HttpResponse.json({ error: 'Unavailable' }, { status: 500 })),
        ...serversHandlers({ servers: offlineServers() }, [])
    ] });
    page.on('request', request => { if (request.method() === 'POST') calls.push(request.url()); });
    await page.goto('/operations/servers?server=server-quaternary');
    await expect(page.getByText('Server control state did not load')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Launch' })).toHaveCount(0);
    expect(calls.filter(url => url.includes('/gameservers/'))).toEqual([]);
});
