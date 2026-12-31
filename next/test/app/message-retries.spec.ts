import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { adminHandlers } from './admin/admin-handlers';
import { adminApi, apiError, route } from './admin/admin-mocks';
import { openApplication } from './application/fixtures';
import { accounts, apiUrl, mockApi } from './mock-api';
import { personnelMocks } from './personnel/personnel-mocks';
import { mockProfile } from './profile/profile-mock';

const failure = (error: string) => HttpResponse.json({ error, statusCode: 500, detailCode: 0, validation: { reports: [] } }, { status: 500 });
const again = (page: Page) => page.getByRole('button', { name: 'Try again' });

function held() {
    let release = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    return { gate, release: () => release() };
}

test('retrying emergency cleanup asks for confirmation again', async ({ page }) => {
    const path = '/modpack/builds/emergency-cleanup';
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'post', path, () => apiError('Busy', 500)), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Emergency Cleanup Stuck Builds' }).click();
    await page.getByRole('button', { name: 'Run cleanup' }).click();
    await again(page).click();
    await expect(page.getByRole('button', { name: 'Run cleanup' })).toBeVisible();
    expect(recorder.find('POST', path)).toHaveLength(1);
    await page.getByRole('button', { name: 'Run cleanup' }).click();
    await expect.poll(() => recorder.find('POST', path).length).toBe(2);
});

test('a tool that fails after you leave the page offers no retry', async ({ page }) => {
    const { gate, release } = held();
    await adminApi(page, recorder => [http.get(`${apiUrl}/discord/roles`, async () => { await gate; return failure('Late'); }), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Get Discord Roles' }).click();
    await page.getByTestId('side-nav').getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/home$/);
    release();
    await expect(page.getByRole('dialog', { name: 'Discord roles did not load' }).getByRole('button')).toHaveText(['Close']);
});

test('an open failure loses its retry when you go back to another page', async ({ page }) => {
    await adminApi(page, recorder => [http.get(`${apiUrl}/discord/roles`, () => failure('Down')), ...adminHandlers(recorder)]);
    await page.goto('/home');
    await page.getByTestId('side-nav').getByRole('link', { name: 'Admin' }).click();
    await page.evaluate(() => { history.pushState({}, '', '/admin/tools'); dispatchEvent(new PopStateEvent('popstate')); });
    await page.getByRole('button', { name: 'Run Get Discord Roles' }).click();
    await expect(again(page)).toBeVisible();
    await page.evaluate(() => { history.pushState({}, '', '/home'); dispatchEvent(new PopStateEvent('popstate')); });
    await expect(page.getByTestId('home')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('button')).toHaveText(['Close']);
});

test('retrying a passkey removal names the passkey again, and the row is held while it is removed', async ({ page }) => {
    const { gate, release } = held();
    let deletes = 0;
    await mockProfile(page, { extra: [http.delete(`${apiUrl}/passkeys/:id`, async () => { if (++deletes > 1) await gate; return failure('Store is down'); })] });
    await page.goto('/profile');
    const options = page.getByRole('button', { name: 'Bitwarden options' });
    const remove = page.getByRole('dialog', { name: "Remove the passkey 'Bitwarden'?" }).getByRole('button', { name: 'Remove passkey' });
    await options.click();
    await page.getByRole('menuitem', { name: 'Remove passkey' }).click();
    await remove.click();
    await expect(page.getByRole('dialog')).toContainText('The server said: Store is down');
    await again(page).click();
    await expect(remove).toBeVisible();
    expect(deletes).toBe(1);
    await remove.click();
    await expect(options).toBeDisabled();
    release();
    await page.getByRole('dialog', { name: 'The passkey was not removed' }).getByRole('button', { name: 'Close' }).click();
    await expect(options).toBeEnabled();
    expect(deletes).toBe(2);
});

for (const service of ['Steam', 'Discord']) {
    for (const [place, open] of [
        ['application', (page: Page) => openApplication(page, service === 'Steam' ? 'steam' : 'discord', [], `/application?${service.toLowerCase()}id=fail`)],
        ['profile', async (page: Page) => { await mockProfile(page); await page.goto(`/profile?${service.toLowerCase()}id=fail`); }]
    ] as const) {
        test(`retrying ${service} on the ${place} asks before it leaves the site`, async ({ page }) => {
            await open(page);
            await expect(page.getByRole('dialog', { name: `${service} did not connect` })).toBeVisible();
            await again(page).click();
            await expect(page.getByRole('button', { name: `Continue to ${service}` })).toBeVisible();
            await expect(page).toHaveURL(new RegExp(`/${place}$`));
        });
    }
}

test('a Steam start that finishes after you leave the profile does not redirect', async ({ page }) => {
    const { gate, release } = held();
    await mockProfile(page);
    await page.goto('/profile');
    const origin = new URL(page.url()).origin;
    await page.route(`${apiUrl}/steamconnection/start`, async route => {
        await gate;
        await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' }, body: JSON.stringify({ url: `${apiUrl}/steamconnection/challenge/late` }) });
    });
    let visits = 0;
    await page.route(`${apiUrl}/steamconnection/challenge/late`, route => { visits++; return route.fulfill({ status: 200, contentType: 'text/html', body: 'steam' }); });
    await page.getByRole('button', { name: 'Reconnect Steam' }).click();
    await page.getByRole('button', { name: 'Continue to Steam' }).click();
    await page.getByTestId('side-nav').getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/home$/);
    const answered = page.waitForResponse(`${apiUrl}/steamconnection/start`);
    release();
    await (await answered).finished();
    await page.waitForTimeout(500);
    expect(visits).toBe(0);
    await expect(page).toHaveURL(/\/home$/);
});

test('retrying a reinstate request reopens it with the reason, and it cannot close while it sends', async ({ page }) => {
    const { gate, release } = held();
    let posts = 0;
    const mocks = personnelMocks({});
    await mockApi(page, { role: 'member', claims: { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['NCO'] }, extra: [http.post(`${apiUrl}/commandrequests/create/reinstate`, async () => {
        if (++posts === 1) return failure('No reviewer');
        await gate;
        return new HttpResponse(null, { status: 200 });
    }), ...mocks.handlers] });
    await page.goto('/personnel/discharges?filter=Hollins');
    await page.getByRole('button', { name: 'Request reinstate' }).click();
    const dialog = page.getByRole('dialog', { name: 'Reinstate Request' });
    await dialog.getByLabel('Reason').fill('Back from deployment');
    await dialog.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('dialog')).toContainText('The server said: No reviewer');
    await again(page).click();
    await expect(dialog.getByLabel('Reason')).toHaveValue('Back from deployment');
    expect(posts).toBe(1);
    await dialog.getByRole('button', { name: 'Submit' }).click();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    release();
    await expect(page.getByText('Reinstate request created')).toBeVisible();
    await expect(dialog).toHaveCount(0);
});

test('a lost connection is not reported as something the server said', async ({ page }) => {
    await adminApi(page, recorder => [...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.route(`${apiUrl}/discord/roles`, route => route.abort());
    await page.getByRole('button', { name: 'Run Get Discord Roles' }).click();
    const dialog = page.getByRole('dialog', { name: 'Discord roles did not load' });
    await expect(dialog).toContainText('Network error - unable to reach the server');
    await expect(dialog).not.toContainText('The server said');
});

for (const [given, reply] of [
    ['no body', () => new HttpResponse(null, { status: 500, statusText: 'Internal Server Error' })],
    ['a proxy page', () => new HttpResponse('<h1>Bad gateway</h1>', { status: 502, headers: { 'Content-Type': 'text/html' } })]
] as const) {
    test(`a failure with ${given} shows the tool's own advice, not made-up server text`, async ({ page }) => {
        await adminApi(page, recorder => [http.get(`${apiUrl}/discord/roles`, reply), ...adminHandlers(recorder)]);
        await page.goto('/admin/tools');
        await page.getByRole('button', { name: 'Run Get Discord Roles' }).click();
        const dialog = page.getByRole('dialog', { name: 'Discord roles did not load' });
        await expect(dialog).toContainText('If it fails again, check the bot');
        await expect(dialog).not.toContainText('The server said');
    });
}

async function toolsWithAccountSwitch(page: Page, reply: () => Promise<Response>) {
    let account = accounts.admin;
    const { hubs } = await adminApi(page, recorder => [http.get(`${apiUrl}/accounts`, () => HttpResponse.json(account)), http.get(`${apiUrl}/discord/roles`, reply), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Get Discord Roles' }).click();
    return async () => {
        await expect.poll(() => hubs.connected('account')).toBe(true);
        account = { ...accounts.admin, id: 'admin-2', displayName: 'Cpl.Whitlock.S', firstname: 'Sam', lastname: 'Whitlock' };
        hubs.send('account', 'ReceiveAccountUpdate');
        await expect(page.locator('.app-profile .app-name')).toContainText('Cpl.Whitlock.S');
        await expect(page).toHaveURL(/\/admin\/tools$/);
    };
}

test('a tool that fails after the account changes offers no retry', async ({ page }) => {
    const { gate, release } = held();
    const switchAccount = await toolsWithAccountSwitch(page, async () => { await gate; return failure('Late'); });
    await switchAccount();
    release();
    await expect(page.getByRole('dialog', { name: 'Discord roles did not load' }).getByRole('button')).toHaveText(['Close']);
});

test('an open failure closes when the account changes', async ({ page }) => {
    const switchAccount = await toolsWithAccountSwitch(page, async () => failure('Down'));
    await expect(again(page)).toBeVisible();
    await switchAccount();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});
