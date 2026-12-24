import { expect, test } from '@playwright/test';
import { HttpResponse } from 'msw';
import { token } from '../mock-api';
import { adminApi, apiError, route } from './admin-mocks';
import { activeAccounts } from './page-fixtures';
import { adminHandlers } from './admin-handlers';
import { expectRunningDots } from './running-dots';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

test('Tools shows the account ID and every tool group', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/accounts/active', activeAccounts)]);
    await page.goto('/admin/tools');
    await expect(page.locator('.uid')).toContainText('Your account ID admin-1');
    await expect(page.locator('.tc h3')).toHaveText(['storageData', 'forumDiscord', 'headset_micTeamSpeak', 'buildBuilds', 'bug_reportDebug']);
    await expect(page.getByRole('button', { name: 'Run Test Notification' })).toBeDisabled();
});

const simple: [string, string, string][] = [
    ['Invalidate Data Caches', 'GET', '/data/invalidate'],
    ['Update Discord Users', 'GET', '/discord/updateuserroles'],
    ['Delete Discord Github Issue Command', 'DELETE', '/discord/commands/newGithubIssue'],
    ['Reload TeamSpeak', 'GET', '/teamspeak/reload']
];

for (const [name, method, path] of simple) {
    test(`${name} calls ${method} ${path}`, async ({ page }) => {
        let release = () => undefined as void;
        const held = new Promise<void>(resolve => { release = resolve; });
        const { recorder } = await adminApi(page, recorder => [route(recorder, method.toLowerCase() as 'get', path, async () => { await held; return {}; }), ...adminHandlers(recorder)]);
        await page.goto('/admin/tools');
        await page.getByRole('button', { name: `Run ${name}` }).click();
        const running = page.getByRole('button', { name: `Running ${name}`, exact: true });
        await expect(running).toBeDisabled();
        await expect(running).toHaveText('Running');
        await expectRunningDots(page.getByRole('status', { name: `${name} running` }));
        release();
        await expect(page.getByRole('button', { name: `Run ${name}` })).toBeVisible();
        expect(recorder.find(method, path)).toHaveLength(1);
    });
}

test('Get Discord Roles shows the roles in a message', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'get', '/discord/roles', 'Admin: 1001\nMember: 1002'), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Get Discord Roles' }).click();
    await expect(page.getByRole('dialog')).toContainText('Admin: 1001');
    expect(recorder.find('GET', '/discord/roles')).toHaveLength(1);
});

test('Trigger Data Export posts an empty body and shows the run; a failure shows the API error', async ({ page }) => {
    let fail = false;
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'post', '/modpack/gamedata/export', () => fail ? HttpResponse.json({ error: 'GameDataExport already running', runId: 'run-41' }, { status: 409 }) : { runId: 'run-41', version: '5.23.1' }), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Trigger Data Export' }).click();
    await expect(page.getByRole('dialog')).toContainText('Data export startedVersion 5.23.1, run run-41');
    expect(recorder.last('POST', '/modpack/gamedata/export')?.body).toEqual({});
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    fail = true;
    await page.getByRole('button', { name: 'Run Trigger Data Export' }).click();
    await expect(page.getByRole('dialog')).toContainText('The server said: GameDataExport already running');
    await expect(page.getByRole('dialog').getByRole('button')).toHaveText(['Close']);
});

test('Emergency cleanup asks first and posts once confirmed', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [route(recorder, 'post', '/modpack/builds/emergency-cleanup', { message: 'Cleaned up 2 builds' }), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Emergency Cleanup Stuck Builds' }).click();
    const confirm = page.getByRole('dialog', { name: 'Run Emergency Cleanup Stuck Builds' });
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    expect(recorder.find('POST', '/modpack/builds/emergency-cleanup')).toHaveLength(0);
    await page.getByRole('button', { name: 'Run Emergency Cleanup Stuck Builds' }).click();
    await confirm.getByRole('button', { name: 'Run cleanup' }).click();
    await expect(page.getByRole('dialog')).toContainText('Cleaned up 2 builds');
    expect(recorder.last('POST', '/modpack/builds/emergency-cleanup')?.body).toEqual({});
});

const silent: [string, 'get' | 'delete', string][] = [
    ['Invalidate Data Caches', 'get', '/data/invalidate'],
    ['Update Discord Users', 'get', '/discord/updateuserroles'],
    ['Delete Discord Github Issue Command', 'delete', '/discord/commands/newGithubIssue'],
    ['Reload TeamSpeak', 'get', '/teamspeak/reload']
];

for (const [name, method, path] of silent) {
    test(`${name} shows its name and the API reason when it fails`, async ({ page }) => {
        await adminApi(page, recorder => [route(recorder, method, path, () => apiError(`${name} rejected`, 500)), ...adminHandlers(recorder)]);
        await page.goto('/admin/tools');
        await page.getByRole('button', { name: `Run ${name}` }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText(name);
        await expect(dialog).toContainText(`${name} rejected`);
    });
}

test('Emergency cleanup failure shows the tool name and the API reason', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'post', '/modpack/builds/emergency-cleanup', () => apiError('A build is still writing', 500)), ...adminHandlers(recorder)]);
    await page.goto('/admin/tools');
    await page.getByRole('button', { name: 'Run Emergency Cleanup Stuck Builds' }).click();
    await page.getByRole('dialog', { name: 'Run Emergency Cleanup Stuck Builds' }).getByRole('button', { name: 'Run cleanup' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Emergency cleanup did not finish');
    await expect(dialog).toContainText('The server said: A build is still writing');
});

test('A super admin impersonates an account and is sent home', async ({ page }) => {
    const { recorder } = await adminApi(page, recorder => [
        route(recorder, 'get', '/accounts/active', activeAccounts),
        route(recorder, 'get', '/auth/impersonate', { token: token('member') })
    ]);
    await page.goto('/admin/tools');
    await expect(page.getByRole('button', { name: 'Impersonate' })).toBeDisabled();
    await page.getByRole('combobox', { name: 'Select account to impersonate' }).click();
    await page.getByRole('option', { name: 'Pte.Gallagher.S' }).click();
    await page.getByRole('button', { name: 'Impersonate' }).click();
    await expect(page).toHaveURL(/\/home$/);
    expect(recorder.last('GET', '/auth/impersonate')?.query).toEqual({ accountId: 'acc-gallagher' });
});

test('Impersonate shows its running state beside the button, not inside it', async ({ page }) => {
    let release = () => undefined as void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await adminApi(page, recorder => [
        route(recorder, 'get', '/accounts/active', activeAccounts),
        route(recorder, 'get', '/auth/impersonate', async () => { await held; return { token: token('member') }; })
    ]);
    await page.goto('/admin/tools');
    await page.getByRole('combobox', { name: 'Select account to impersonate' }).click();
    await page.getByRole('option', { name: 'Pte.Gallagher.S' }).click();
    const button = page.getByRole('button', { name: 'Impersonate', exact: true });
    await button.click();
    await expect(button).toBeDisabled();
    await expect(button.getByRole('status')).toHaveCount(0);
    await expectRunningDots(page.getByRole('status', { name: 'Impersonating' }));
    release();
    await expect(page).toHaveURL(/\/home$/);
});

test('An admin without super admin does not see impersonation', async ({ page }) => {
    await adminApi(page, recorder => [route(recorder, 'get', '/accounts/active', activeAccounts)], { claims: { 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['ADMIN', 'MEMBER'] } });
    await page.goto('/admin/tools');
    await expect(page.locator('.tc')).toHaveCount(5);
    await expect(page.getByText('Impersonate an account')).toHaveCount(0);
});
