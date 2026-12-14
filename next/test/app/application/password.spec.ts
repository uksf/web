import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, token } from '../mock-api';
import { apiError, called, ok, openApplication } from './fixtures';

const typePassword = async (page: Page, id: string, value: string) => { await page.locator(`#${id}`).locator('..').click(); await page.keyboard.type(value); };

test('the sign-in page shows the art panel and only the Apply header action', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openApplication(page, null, [], '/login');
    await expect(page.getByRole('region', { name: 'United Kingdom Special Forces' })).toContainText('Main operations every Saturday');
    await expect(page.getByRole('link', { name: 'Apply', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveCount(0);
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.getByRole('region', { name: 'United Kingdom Special Forces' })).toBeHidden();
});

test('a reset request sends the email and confirms it', async ({ page }) => {
    const { calls } = await openApplication(page, null, [http.post(`${apiUrl}/auth/passwordReset`, () => ok())], '/login');
    await page.getByRole('button', { name: 'Reset Password' }).click();
    const send = page.getByRole('button', { name: 'Send reset link' });
    await expect(send).toBeDisabled();
    await page.getByLabel('Email').fill('tom.mercer@example.com');
    await send.click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await expect(page.getByText('Not there after a few minutes? Check your spam folder')).toBeVisible();
    expect(called(calls, 'POST', '/auth/passwordReset')[0].body).toEqual({ email: 'tom.mercer@example.com' });
    await page.getByRole('button', { name: 'Return to sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('a reset request failure shows the API error', async ({ page }) => {
    await openApplication(page, null, [http.post(`${apiUrl}/auth/passwordReset`, () => apiError('Too many requests'))], '/login');
    await page.getByRole('button', { name: 'Reset Password' }).click();
    await page.getByLabel('Email').fill('tom.mercer@example.com');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('alert')).toHaveText(/Too many requests/);
});

test('setting a new password signs in and goes home', async ({ page }) => {
    const { state, calls } = await openApplication(page, null, [http.post(`${apiUrl}/auth/passwordReset/reset-code`, () => { state.signedIn = true; return HttpResponse.json({ token: token('member') }); })], '/login?reset=reset-code');
    state.account = { id: 'member-1', membershipState: 2 };
    const submit = page.getByRole('button', { name: 'Set password and sign in' });
    await page.getByLabel('Email').fill('tom.mercer@example.com');
    await typePassword(page, 'password', 'a-long-password');
    await typePassword(page, 'confirm', 'a-long-passwort');
    await expect(page.getByText('Passwords are not the same')).toBeVisible();
    await expect(submit).toBeDisabled();
    await page.locator('#confirm').press('Backspace');
    await page.keyboard.type('d');
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page).toHaveURL(/\/home$/);
    expect(called(calls, 'POST', '/auth/passwordReset/reset-code')[0].body).toMatchObject({ email: 'tom.mercer@example.com', password: 'a-long-password' });
});

test('an invalid reset link offers a new link, other failures show inline', async ({ page }) => {
    let reply = 'Password reset failed (Invalid code)';
    await openApplication(page, null, [http.post(`${apiUrl}/auth/passwordReset/reset-code`, () => apiError(reply))], '/login?reset=reset-code');
    await page.getByLabel('Email').fill('tom.mercer@example.com');
    await typePassword(page, 'password', 'a-long-password');
    await typePassword(page, 'confirm', 'a-long-password');
    await page.getByRole('button', { name: 'Set password and sign in' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('That reset link is not valid');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
    reply = 'No user found with that email';
    await page.getByRole('button', { name: 'Set password and sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText(/No user found with that email/);
    reply = 'Password reset failed (Invalid code)';
    await page.getByRole('button', { name: 'Set password and sign in' }).click();
    await page.getByRole('button', { name: 'Send a new link' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
});
