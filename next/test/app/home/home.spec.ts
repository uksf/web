import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';

test('member Home shows the clocks, TeamSpeak and Discord from the API', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-04T12:00:00Z'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { calls } = await mockApi(page, { role: 'member', instagram: [{ id: 'i1', media_url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }] });
    await page.goto('/home');
    const home = page.getByTestId('home');
    await expect(home.locator('h1 time')).toHaveText('12:00:00');
    await expect(home).toContainText('GMT · 12:00');
    await expect(home).toContainText('CET · 13:00');
    await expect(home).toContainText('EST · 07:00');
    await expect(page.getByTestId('discord')).toContainText('23 online');
    await expect(page.getByTestId('discord').getByRole('link', { name: 'Open' })).toHaveAttribute('href', 'https://discord.uk-sf.co.uk');
    await expect(page.getByTestId('teamspeak')).toContainText('8 online');
    await expect(page.getByTestId('teamspeak').getByRole('link', { name: 'Join' })).toHaveAttribute('href', 'ts3server://uk-sf.co.uk');
    await expect(page.getByTestId('teamspeak').locator('.tg small')).toHaveText(['Command Staff', 'Recruitment Staff', 'Members', 'Guests']);
    await expect(page.getByTestId('gallery')).toHaveCount(0);
    expect(calls).not.toContain('GET /instagram');
});

test('guest Home shows the Instagram feed from the API', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'guest', instagram: [{ id: 'i1', media_url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }, { id: 'i2' }] });
    await page.goto('/home');
    await expect(page.getByTestId('gallery').getByRole('img')).toHaveCount(1);
    expect(calls).toContain('GET /instagram');
});

test('TeamSpeak refreshes when the hub says the clients changed', async ({ page }) => {
    let online: unknown = { members: [{ displayName: 'Pte.Kowalski.J' }] };
    const { hubs } = await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/teamspeak/onlineAccounts`, () => HttpResponse.json(online))] });
    await page.goto('/home');
    await expect(page.getByTestId('teamspeak')).toContainText('1 online');
    await expect.poll(() => hubs.connected('teamspeakClients')).toBe(true);
    online = { commanders: [], recruiters: [], members: [], guests: [] };
    hubs.send('teamspeakClients', 'ReceiveClients', []);
    await expect(page.getByTestId('teamspeak')).toContainText('Nobody on');
    await expect(page.getByTestId('teamspeak').locator('.tg')).toHaveCount(0);
});

test('Home shows unavailable states when the integrations fail', async ({ page }) => {
    await mockApi(page, { role: 'member', discord: { available: false, onlineCount: null }, extra: [http.get(`${apiUrl}/teamspeak/onlineAccounts`, () => HttpResponse.json({ error: 'TeamSpeak is down', statusCode: 500 }, { status: 500 }))] });
    await page.goto('/home');
    await expect(page.getByTestId('discord')).toContainText('Online count unavailable');
    await expect(page.getByTestId('teamspeak')).toContainText('Online list unavailable');
    await expect(page.getByTestId('gallery')).toHaveCount(0);
});

test('the hero links match the account state', async ({ page }) => {
    await mockApi(page, { role: 'guest' });
    await page.goto('/home');
    await page.getByTestId('home').getByRole('link', { name: 'About UKSF' }).click();
    await expect(page).toHaveURL(/\/information\/about$/);
    await page.goto('/home');
    await page.getByTestId('home').getByRole('link', { name: 'Apply to join' }).click();
    await expect(page).toHaveURL(/\/application$/);

    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await mockApi(page, { role: 'applicant' });
    await page.goto('/home');
    await expect(page.getByTestId('home')).toContainText('Under review');
    await page.getByTestId('home').getByRole('link', { name: 'Modpack guide' }).click();
    await expect(page).toHaveURL(/\/modpack\/guide$/);
});
