import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { creationOptions, fakeWebAuthn } from '../fake-webauthn';
import { apiUrl } from '../mock-api';
import { called, mockProfile, type ProfileMock } from './profile-mock';

async function openPasswordDialog(page: Page, mock: ProfileMock = {}) {
    const { calls } = await mockProfile(page, mock);
    await page.goto('/profile');
    await expect(page.getByRole('region', { name: 'Sign-in' }).or(page.getByText('Passkeys', { exact: true })).first()).toBeVisible();
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Change password' });
    const fill = (name: string, value: string) => dialog.getByRole('textbox', { name, exact: true }).fill(value);
    return { calls, dialog, fill, submit: dialog.getByRole('button', { name: 'Change password' }) };
}

test('changing a password needs the current one and sends it', async ({ page }) => {
    const { calls, dialog, fill, submit } = await openPasswordDialog(page);
    await expect(dialog.locator('label')).toHaveText(['Current password', 'New password', 'Confirm new password']);
    await fill('New password', 'correct-horse');
    await fill('Confirm new password', 'correct-horse');
    await expect(submit).toBeDisabled();
    await fill('Current password', 'old-horse');
    await submit.click();
    await expect(page).toHaveURL(/\/login$/);
    expect(called(calls, 'PUT', '/accounts/password').map(call => call.body)).toEqual([{ password: 'correct-horse', currentPassword: 'old-horse' }]);
});

test('a wrong current password keeps the dialog open and says why', async ({ page }) => {
    const { dialog, fill, submit } = await openPasswordDialog(page, { extra: [
        http.put(`${apiUrl}/accounts/password`, () => HttpResponse.json({ error: 'That is not your current password', statusCode: 400 }, { status: 400 }))
    ] });
    await fill('Current password', 'wrong-horse');
    await fill('New password', 'correct-horse');
    await fill('Confirm new password', 'correct-horse');
    await submit.click();
    await expect(dialog.getByRole('alert')).toHaveText('That is not your current password');
    await expect(page).toHaveURL(/\/profile$/);
});

for (const recovery of ['Try again', 'Add a passkey']) {
    test(`an account with only passkeys is never asked for a password after a failed load and ${recovery}`, async ({ page }) => {
        await fakeWebAuthn(page, { conditional: false, createCapability: false });
        let down = true;
        const added = { id: 'pk2', credentialId: 'cred-2', name: 'Bitwarden', created: '2026-10-01T10:00:00Z', lastUsed: null };
        await mockProfile(page, { extra: [
            http.get(`${apiUrl}/passkeys`, () => down ? HttpResponse.json({ error: 'down', statusCode: 500 }, { status: 500 }) : HttpResponse.json({ hasPassword: false, passkeys: [added] })),
            creationOptions('/passkeys/options'),
            http.post(`${apiUrl}/passkeys`, () => { down = false; return HttpResponse.json(added); })
        ] });
        await page.goto('/profile');
        await expect(page.getByText('Your sign-in details did not load')).toBeVisible({ timeout: 15_000 });
        const change = page.getByRole('button', { name: 'Change', exact: true });
        await expect(change).toBeDisabled();
        if (recovery === 'Try again') down = false;
        await page.getByRole('button', { name: recovery }).click();
        await change.click();
        await expect(page.getByRole('dialog', { name: 'Change password' }).locator('label')).toHaveText(['New password', 'Confirm new password']);
    });
}

test('an account with only passkeys sets a password without a current one', async ({ page }) => {
    const { calls, dialog, fill, submit } = await openPasswordDialog(page, { passkeys: { hasPassword: false, passkeys: [{ id: 'pk1', credentialId: 'cred-1', name: 'MacBook Pro', created: '2026-09-30T10:00:00Z' }] } });
    await expect(dialog.locator('label')).toHaveText(['New password', 'Confirm new password']);
    await fill('New password', 'correct-horse');
    await fill('Confirm new password', 'correct-horse');
    await submit.click();
    await expect(page).toHaveURL(/\/login$/);
    expect(called(calls, 'PUT', '/accounts/password').map(call => call.body)).toEqual([{ password: 'correct-horse' }]);
});
