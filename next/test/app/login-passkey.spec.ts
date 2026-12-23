import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { fakeWebAuthn, options, refreshed, signedIn } from './fake-webauthn';
import { apiUrl, mockApi, token } from './mock-api';

const prompts = (page: Page) => page.evaluate(() => (window as unknown as { webauthn: unknown[] }).webauthn);
const passkeySignIn = () => [options(), signedIn(), refreshed(), http.post(`${apiUrl}/auth/passkey`, () => HttpResponse.json({ token: token('member') }))];

test('following Sign in offers a saved passkey straight away', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, immediate: true, createCapability: false });
    await mockApi(page, { role: 'guest', extra: passkeySignIn() });
    await page.goto('/home');
    await page.getByTestId('header').getByRole('link', { name: 'Sign in' }).click();
    await expect(page.getByTestId('header').getByRole('link', { name: 'Sign in' })).toHaveCount(0);
    await expect(page).toHaveURL(/\/home$/);
    expect(await prompts(page)).toEqual([{ get: 'immediate' }]);
});

test('a device that used a passkey before is prompted on load, and cancelling leaves the form usable', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, getError: 'NotAllowedError', createCapability: false });
    await page.addInitScript(() => window.localStorage.setItem('device_has_passkey', 'true'));
    await mockApi(page, { role: 'guest', extra: passkeySignIn() });
    await page.goto('/login');
    await expect.poll(() => prompts(page)).toEqual([{ get: 'modal' }]);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Sign in with a passkey/ })).toBeEnabled();
});

test('signing out does not prompt for the passkey again', async ({ page }) => {
    await fakeWebAuthn(page, { conditional: false, immediate: true, createCapability: false });
    await page.addInitScript(() => window.localStorage.setItem('device_has_passkey', 'true'));
    await mockApi(page, { role: 'member', extra: [options()] });
    await page.goto('/home');
    await page.getByTestId('header').getByRole('button', { name: /profile|account|menu/i }).last().click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page.getByRole('form', { name: 'Sign in' })).toBeVisible();
    await page.waitForTimeout(500);
    expect(await prompts(page)).toEqual([]);
});
