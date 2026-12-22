import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { account, called, ok, openApplication, type Account } from './fixtures';

const background = 'Personal background - tell us a little about yourself';

async function fillDetails(page: Page) {
    await page.getByLabel('How much experience do you have playing Arma?').fill('Lots');
    await page.getByLabel('Other units - have you ever been in an Arma unit? Which?').fill('None');
    await page.getByLabel(background).fill('A tester');
    await page.getByRole('combobox', { name: 'Where did you hear about UKSF?' }).click();
    await page.getByRole('option', { name: 'Reddit' }).click();
}

test('a submitted application whose account refresh fails offers a refresh retry and never posts again', async ({ page }) => {
    const server = { account: account('details'), failing: false };
    const { calls } = await openApplication(page, 'details', [
        http.get(`${apiUrl}/accounts`, () => server.failing ? new HttpResponse(null, { status: 503 }) : HttpResponse.json(server.account)),
        http.post(`${apiUrl}/accounts/applicant-1/application`, () => { server.account = account('submitted'); server.failing = true; return ok(); })
    ]);
    await fillDetails(page);
    const submit = page.getByRole('button', { name: 'Submit' });
    await submit.click();
    const retry = page.getByRole('button', { name: 'Retry account refresh' });
    await expect(retry).toBeVisible();
    await expect(submit).toBeDisabled();
    await submit.click({ force: true });
    await page.getByLabel(background).press('Control+Enter');
    expect(called(calls, 'POST', '/accounts/applicant-1/application')).toHaveLength(1);
    server.failing = false;
    await retry.click();
    await expect(page.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();
    expect(called(calls, 'POST', '/accounts/applicant-1/application')).toHaveLength(1);
});

test('the edit form stays locked while the update saves and the account refreshes', async ({ page }) => {
    const server: { account: Account; holdAccount: boolean } = { account: account('submitted'), holdAccount: false };
    let releasePut = () => {};
    let releaseAccount = () => {};
    const heldPut = new Promise<void>(resolve => { releasePut = resolve; });
    const heldAccount = new Promise<void>(resolve => { releaseAccount = resolve; });
    await openApplication(page, 'submitted', [
        http.get(`${apiUrl}/accounts`, async () => { if (server.holdAccount) await heldAccount; return HttpResponse.json(server.account); }),
        http.put(`${apiUrl}/accounts/applicant-1/application`, async ({ request }) => {
            await heldPut;
            server.account = { ...server.account, ...(await request.json() as object) };
            server.holdAccount = true;
            return ok();
        })
    ]);
    await page.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Application' });
    const field = form.getByLabel(background);
    await field.fill('first');
    await form.getByRole('button', { name: 'Update' }).click();
    await expect(field).toBeDisabled();
    await expect(form.getByRole('checkbox', { name: 'Officer' })).toBeDisabled();
    await expect(form.getByRole('combobox', { name: 'Where did you hear about UKSF?' })).toBeDisabled();
    releasePut();
    await expect(page.getByRole('dialog')).toContainText('Your application was successfully updated');
    await expect(field).toBeDisabled();
    releaseAccount();
    await expect(field).toBeEnabled();
    await expect(field).toHaveValue('first');
    await field.fill('second');
    await expect(field).toHaveValue('second');
});

test('toggling a preference off and on again leaves Update disabled', async ({ page }) => {
    await openApplication(page, 'submitted');
    await page.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Application' });
    const nco = form.getByRole('checkbox', { name: 'NCO' });
    await nco.click();
    await expect(form.getByRole('button', { name: 'Update' })).toBeEnabled();
    await nco.click();
    await expect(nco).toHaveAttribute('aria-checked', 'true');
    await expect(form.getByRole('button', { name: 'Update' })).toBeDisabled();
});
