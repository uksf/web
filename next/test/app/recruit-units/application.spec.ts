import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { recruiterOptions } from './rec-mock';

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
    await page.setViewportSize({ width: 1440, height: 900 });
});

test('a waiting application shows details, contacts and chat from the API', async ({ page }) => {
    const { mock } = recruiterOptions();
    const { calls } = await mockApi(page, mock);
    await page.goto('/recruitment/tom');
    const view = page.getByTestId('application');
    await expect(view.getByRole('heading', { level: 1 })).toHaveText('Tom MercerWaiting');
    await expect(view).toContainText('SR1 Sgt.Thackeray.B');
    await expect(page.getByTestId('application-dates')).toContainText('Applied6 Dec 2026');
    await expect(page.getByTestId('application-dates')).toContainText('Next candidate opSat 12 Dec');
    await expect(page.getByTestId('candidate')).toContainText('Found us throughReddit');
    await expect(page.getByTestId('candidate')).toContainText('Age28 years 8 months');
    await expect(page.getByTestId('experience')).toContainText('AviationNCO');
    await expect(page.getByTestId('contacts')).toContainText('Online as Rct.Mercer.T');
    await expect(page.getByTestId('comments').locator('.m p')).toHaveText(['Hi Tom, welcome. Are you free for a candidate op this Saturday at 19:30 UK time?', 'Yes, I can make Saturday. Modpack is installed.']);
    await expect(page.getByRole('tab', { name: 'Recruiter chat2' })).toBeVisible();
    for (const path of ['GET /recruitment/applications/tom', 'GET /teamspeak/tom/onlineUserDetails', 'GET /discord/tom/onlineUserDetails', 'GET /commentthread/tom-chat', 'GET /commentthread/canpost/tom-chat']) await expect.poll(() => calls).toContain(path);
    await expect(view.getByRole('combobox', { name: 'SR1' })).toHaveCount(0);
});

test('approve posts the accepted state and the page shows Accepted', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment/tom');
    await page.getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tom MercerAccepted');
    expect(api.sent.at(-1)).toEqual({ method: 'POST', path: '/recruitment/applications/tom', body: { updatedState: 0 } });
});

test('reject asks first; cancel, Escape and outside click keep it waiting, confirm posts rejected', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment/tom');
    const dialog = page.getByRole('dialog', { name: 'Reject Tom Mercer?' });
    await page.getByRole('button', { name: 'Reject' }).click();
    await expect(dialog).toContainText('Tom sees Rejected on the application');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Reject' }).click();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Reject' }).click();
    await page.mouse.click(10, 10);
    await expect(dialog).toHaveCount(0);
    expect(api.sent.filter(item => item.path === '/recruitment/applications/tom')).toEqual([]);
    await page.getByRole('button', { name: 'Reject' }).click();
    await dialog.getByRole('button', { name: 'Reject application' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tom MercerRejected');
    expect(api.sent.at(-1)).toEqual({ method: 'POST', path: '/recruitment/applications/tom', body: { updatedState: 1 } });
    await page.getByRole('button', { name: 'Reactivate' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tom MercerWaiting');
    expect(api.sent.at(-1)).toEqual({ method: 'POST', path: '/recruitment/applications/tom', body: { updatedState: 2 } });
});

test('an accepted member can be reset to candidate after confirming', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment/zach');
    await expect(page.getByTestId('application-dates')).toContainText('Accepted27 Nov 2026');
    await expect(page.getByTestId('application-dates')).toContainText('Took3 days');
    await page.getByRole('button', { name: 'Reset to candidate' }).click();
    await page.getByRole('dialog', { name: 'Reset Zach Quarry to a candidate?' }).getByRole('button', { name: 'Reset to candidate' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Zach QuarryWaiting');
    expect(api.sent.at(-1)).toEqual({ method: 'POST', path: '/recruitment/applications/zach', body: { updatedState: 2 } });
});

test('an under-age applicant cannot be approved', async ({ page }) => {
    const { mock } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment/young');
    await expect(page.getByRole('button', { name: 'Approve' })).toBeDisabled();
    await expect(page.getByTestId('candidate')).toContainText('Age14 years 2 months');
});

test('a lead reassigns SR1 through the recruiter endpoint', async ({ page }) => {
    const { mock, api } = recruiterOptions({ lead: true });
    await mockApi(page, mock);
    await page.goto('/recruitment/tom');
    const select = page.getByRole('combobox', { name: 'SR1' });
    await expect(select).toContainText('Sgt.Thackeray.B');
    await select.click();
    await expect(page.getByRole('option')).toHaveText(['Sgt.Thackeray.B', 'Cpl.Okafor.N']);
    await page.getByRole('option', { name: 'Cpl.Okafor.N' }).click();
    await expect(select).toContainText('Cpl.Okafor.N');
    expect(api.sent.at(-1)).toEqual({ method: 'POST', path: '/recruitment/applications/tom/recruiter', body: { newRecruiter: 'r-okafor' } });
});

test('a failed recruiter message keeps the draft and reports the error', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const { mock } = recruiterOptions();
    mock.extra = [http.put(`${apiUrl}/commentthread/tom-chat`, async () => {
        await held;
        return HttpResponse.json({ error: 'Message was rejected', statusCode: 400 }, { status: 400 });
    }), ...(mock.extra ?? [])];
    await mockApi(page, mock);
    await page.goto('/recruitment/tom');
    const message = page.getByRole('textbox', { name: 'Message' });
    await message.fill('Keep my draft');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(message).toBeDisabled();
    release();
    await expect(page.getByRole('dialog')).toContainText('Message was rejected');
    await expect(message).toHaveValue('Keep my draft');
    await expect(message).toBeEnabled();
});

test('chat posts and deletes messages and follows the comment hub', async ({ page }) => {
    const { mock, api } = recruiterOptions();
    const { hubs } = await mockApi(page, mock);
    await page.goto('/recruitment/tom');
    await page.getByRole('tab', { name: /Recruiter chat/ }).click();
    const comments = page.getByTestId('comments');
    await expect(comments.locator('.m p')).toHaveText(['Taking a look at his history now.', 'Steam profile checks out.']);
    await expect(comments.getByRole('button', { name: 'Delete message' })).toHaveCount(1);
    await page.getByRole('textbox', { name: 'Message' }).fill('Booked him for Saturday');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(comments.locator('.m p').last()).toHaveText('Booked him for Saturday');
    expect(api.sent.at(-1)).toEqual({ method: 'PUT', path: '/commentthread/tom-sr1', body: { content: 'Booked him for Saturday' } });
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('');
    await comments.getByRole('button', { name: 'Delete message' }).first().click();
    await expect(comments.locator('.m p')).toHaveText(['Steam profile checks out.', 'Booked him for Saturday']);
    expect(api.sent.at(-1)).toEqual({ method: 'POST', path: '/commentthread/tom-sr1/s1', body: {} });
    await expect.poll(() => hubs.connected('commentThread')).toBe(true);
    hubs.send('commentThread', 'ReceiveComment', { id: 'live', author: 'r-okafor', content: 'Live from the hub', displayName: 'Cpl.Okafor.N', timestamp: '2026-12-09T11:59:00Z' });
    await expect(comments.locator('.m p').last()).toHaveText('Live from the hub');
    hubs.send('commentThread', 'DeleteComment', 'live');
    await expect(comments.locator('.m p')).toHaveCount(2);
});

test('an unknown application shows not found', async ({ page }) => {
    const { mock } = recruiterOptions();
    await mockApi(page, mock);
    await page.goto('/recruitment/nobody');
    await expect(page.getByText('Application not found')).toBeVisible();
    await page.getByRole('link', { name: 'Back to recruitment' }).click();
    await expect(page).toHaveURL(/\/recruitment$/);
});

test('phone application has actions on top and details, chat and SR1 chat tabs', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 1340 });
    const { mock } = recruiterOptions({ lead: true });
    await mockApi(page, mock);
    await page.goto('/recruitment/tom');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tom Mercer');
    await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible();
    await expect(page.getByTestId('candidate')).toBeVisible();
    await page.getByRole('tab', { name: 'Chat 2', exact: true }).click();
    await expect(page.getByTestId('comments').locator('.m')).toHaveCount(2);
    await page.getByRole('tab', { name: 'SR1 chat 2' }).click();
    await expect(page.getByTestId('comments')).toContainText('Steam profile checks out.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
