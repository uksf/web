import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { account, apiError, called, ok, openApplication } from './fixtures';

test('a submitted applicant sees the next steps and the latest chat, and sends a message', async ({ page }) => {
    const { calls, hubs } = await openApplication(page, 'submitted');
    await expect(page.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();
    await expect(page.getByText('Cdt.Mercer.T')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open the guide' })).toHaveAttribute('href', '/modpack/guide');
    const chat = page.getByRole('region', { name: 'Application chat' });
    await expect(chat.locator('.m')).toHaveCount(4);
    await expect(chat.locator('.m').last()).toContainText('Great. Join TeamSpeak at 19:00');
    await chat.getByRole('button', { name: 'Show 4 earlier messages' }).click();
    await expect(chat.locator('.m')).toHaveCount(8);
    await expect(chat.locator('.m').first()).toContainText('Welcome. I will be your recruitment officer.');
    await chat.getByLabel('Message').fill('See you Saturday');
    await chat.getByRole('button', { name: 'Send' }).click();
    await expect(chat.locator('.m').last()).toContainText('See you Saturday');
    expect(called(calls, 'PUT', '/commentthread/thread-1')[0].body).toEqual({ content: 'See you Saturday' });
    await expect(chat.getByLabel('Message')).toHaveValue('');
    await expect.poll(() => hubs.connected('commentThread')).toBe(true);
    hubs.send('commentThread', 'ReceiveComment', { id: 'live-1', author: 'recruiter-1', displayName: 'Sgt.Thackeray.B', content: 'Live reply', timestamp: new Date().toISOString() });
    await expect(chat.locator('.m').last()).toContainText('Live reply');
    hubs.send('commentThread', 'DeleteComment', 'live-1');
    await expect(chat.getByText('Live reply')).toHaveCount(0);
});

test('a failed message keeps the draft and reports the error', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    await openApplication(page, 'submitted', [http.put(`${apiUrl}/commentthread/thread-1`, async () => {
        await held;
        return apiError('Message was rejected');
    })]);
    const message = page.getByRole('region', { name: 'Application chat' }).getByLabel('Message');
    await message.fill('Keep my draft');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(message).toBeDisabled();
    release();
    await expect(page.getByRole('dialog')).toContainText('Message was rejected');
    await expect(message).toHaveValue('Keep my draft');
    await expect(message).toBeEnabled();
});

test('an applicant cannot submit whitespace-only messages', async ({ page }) => {
    const { calls } = await openApplication(page, 'submitted');
    const chat = page.getByRole('region', { name: 'Application chat' });
    const message = chat.getByLabel('Message');
    const send = chat.getByRole('button', { name: 'Send' });
    await message.fill('   ');
    await expect(send).toBeDisabled();
    await message.press('Enter');
    expect(called(calls, 'PUT', '/commentthread/thread-1')).toEqual([]);
});

test('an applicant deletes their own message', async ({ page }) => {
    const { calls } = await openApplication(page, 'submitted', [http.post(`${apiUrl}/commentthread/thread-1/c7`, () => ok())]);
    const own = page.locator('.m.me').filter({ hasText: 'Modpack is installed' });
    await own.hover();
    await own.getByRole('button', { name: 'Delete comment' }).click();
    await expect(page.getByText('Modpack is installed')).toHaveCount(0);
    expect(called(calls, 'POST', '/commentthread/thread-1/c7')).toHaveLength(1);
});

test('an applicant edits the submitted application', async ({ page }) => {
    const { calls } = await openApplication(page, 'submitted', [http.put(`${apiUrl}/accounts/applicant-1/application`, () => ok())]);
    await page.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Application' });
    await expect(form.getByLabel('How much experience do you have playing Arma?')).toHaveValue(/Around 2,000 hours/);
    await expect(form.getByRole('checkbox', { name: 'Medic' })).toHaveAttribute('aria-checked', 'true');
    await expect(form.getByRole('combobox', { name: 'Where did you hear about UKSF?' })).toContainText('Reddit');
    const update = form.getByRole('button', { name: 'Update' });
    await expect(update).toBeDisabled();
    await form.getByRole('checkbox', { name: 'Officer' }).click();
    await update.click();
    await expect(page.getByRole('dialog')).toContainText('Your application was successfully updated');
    expect(called(calls, 'PUT', '/accounts/applicant-1/application')[0].body).toEqual({ name: '', armaExperience: 'Around 2,000 hours, mostly co-op and some public milsim servers.', unitsExperience: 'No', background: 'Software tester from Leeds. I play most evenings and I like slow, planned operations.', militaryExperience: false, reference: 'Reddit', rolePreferences: ['NCO', 'Officer', 'Medic'] });
});

for (const membershipState of [2, 3]) {
    for (const connected of [false, true]) {
        test(`membership ${membershipState}, connected ${connected}, without application is unavailable`, async ({ page }) => {
            const user = { ...account(connected ? 'details' : 'teamspeak'), membershipState, application: null };
            await openApplication(page, 'submitted', [http.get(`${apiUrl}/accounts`, () => HttpResponse.json(user))]);
            await expect(page.getByText('Application unavailable')).toBeVisible();
            await expect(page.getByText('Application submitted')).toHaveCount(0);
            await expect(page.getByRole('button', { name: 'Submit' })).toHaveCount(0);
        });
    }
}

test('editing background preserves legacy preferences and reference', async ({ page }) => {
    const legacy = { ...account('submitted'), rolePreferences: ['NCO', 'Legacy role'], reference: 'Legacy source' };
    const { calls } = await openApplication(page, 'submitted', [
        http.get(`${apiUrl}/accounts`, () => HttpResponse.json(legacy)),
        http.put(`${apiUrl}/accounts/applicant-1/application`, () => ok())
    ]);
    await page.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Application' });
    await form.getByLabel('Personal background - tell us a little about yourself').fill('Updated background');
    await form.getByRole('button', { name: 'Update' }).click();
    const body = called(calls, 'PUT', '/accounts/applicant-1/application')[0].body as { rolePreferences: string[]; reference: string };
    expect(body.rolePreferences).toEqual(['NCO', 'Legacy role']);
    expect(body.reference).toBe('Legacy source');
});

test('a rejected applicant sees the decision and the chat', async ({ page }) => {
    await openApplication(page, 'rejected');
    await expect(page.getByRole('heading', { name: 'Application rejected' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Application chat' }).getByLabel('Message')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
});

test('reconnecting a closed application chat does not request posting permission', async ({ page }) => {
    await page.addInitScript(() => {
        const calls: string[] = [];
        (window as unknown as { fetchCalls: string[] }).fetchCalls = calls;
        const fetcher = window.fetch;
        window.fetch = (input, init) => { calls.push(String(input)); return fetcher(input, init); };
    });
    const { calls, hubs } = await openApplication(page, 'accepted');
    await expect(page.getByText('This chat closed when you joined')).toBeVisible();
    await expect.poll(() => hubs.connected('commentThread')).toBe(true);
    const before = hubs.negotiated.filter(endpoint => endpoint === 'commentThread').length;
    hubs.drop('commentThread');
    await expect.poll(() => hubs.negotiated.filter(endpoint => endpoint === 'commentThread').length, { timeout: 20000 }).toBeGreaterThan(before);
    await expect.poll(() => called(calls, 'GET', '/commentthread/thread-1').length).toBeGreaterThan(1);
    expect(calls.filter(call => call.path.includes('canpost'))).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { fetchCalls: string[] }).fetchCalls)).not.toContain(`${apiUrl}null`);
});

test('an accepted member sees their application with the SR1 and a closed chat', async ({ page }) => {
    const { calls } = await openApplication(page, 'accepted');
    await expect(page.getByRole('heading', { name: 'Accepted' })).toBeVisible();
    await expect(page.getByText('Sgt.Thackeray.B').first()).toBeVisible();
    await expect(page.getByText('24 Nov 2026')).toBeVisible();
    await expect(page.getByText('27 Nov 2026')).toBeVisible();
    await expect(page.getByText('14 Mar 1998')).toBeVisible();
    await expect(page.getByText('This chat closed when you joined')).toBeVisible();
    await expect(page.getByLabel('Message')).toHaveCount(0);
    expect(called(calls, 'GET', '/accounts/recruiter-1')).toHaveLength(1);
});
