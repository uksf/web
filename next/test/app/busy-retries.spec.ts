import { expect, test, type Locator, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { adminApi } from './admin/admin-mocks';
import { adminHandlers } from './admin/admin-handlers';
import { account, called, ok, openApplication } from './application/fixtures';
import { mockCommand } from './command-org/command-mock';
import { infoState, mockInfo } from './info/info-mock';
import { apiUrl } from './mock-api';
import { mockProfile, passkeys } from './profile/profile-mock';

function gate() {
    let open = () => undefined as void;
    const held = new Promise<void>(resolve => { open = resolve; });
    return { open: () => open(), held };
}

const down = () => new HttpResponse(null, { status: 503 });
const refusal = (error: string) => HttpResponse.json({ error, statusCode: 400 }, { status: 400 });

async function expectOnlyBusy(page: Page, button: Locator, box: { width: number; height: number }) {
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button).toBeDisabled();
    await expect(page.locator('button[aria-busy="true"]')).toHaveCount(1);
    const now = (await button.boundingBox())!;
    expect(now.width).toBeCloseTo(box.width, 1);
    expect(now.height).toBeCloseTo(box.height, 1);
}

test('retrying the account refresh spins Retry, not Submit, and posts the application once', async ({ page }) => {
    const server = { account: account('details'), mode: 'ok' as 'ok' | 'failing' | 'held' };
    const refresh = gate();
    const { calls } = await openApplication(page, 'details', [
        http.get(`${apiUrl}/accounts`, async () => {
            if (server.mode === 'failing') return down();
            if (server.mode === 'held') await refresh.held;
            return HttpResponse.json(server.account);
        }),
        http.post(`${apiUrl}/accounts/applicant-1/application`, () => { server.account = account('submitted'); server.mode = 'failing'; return ok(); })
    ]);
    await page.getByLabel('How much experience do you have playing Arma?').fill('Lots');
    await page.getByLabel('Other units - have you ever been in an Arma unit? Which?').fill('None');
    await page.getByLabel('Personal background - tell us a little about yourself').fill('A tester');
    await page.getByRole('combobox', { name: 'Where did you hear about UKSF?' }).click();
    await page.getByRole('option', { name: 'Reddit' }).click();
    const submit = page.getByRole('button', { name: 'Submit' });
    await submit.click();
    const retry = page.getByRole('button', { name: 'Retry account refresh' });
    await expect(retry).toBeVisible();
    const box = (await retry.boundingBox())!;
    server.mode = 'held';
    await retry.click();
    await expectOnlyBusy(page, retry, box);
    await expect(submit).toBeDisabled();
    refresh.open();
    await expect(page.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();
    expect(called(calls, 'POST', '/accounts/applicant-1/application')).toHaveLength(1);
});

test('two board deletes run at once: each keeps its own ring and the first refusal is shown', async ({ page }) => {
    const state = infoState();
    const [first, second] = state.boards;
    const gates = new Map([[first.id, gate()], [second.id, gate()]]);
    const deletes: string[] = [];
    await mockInfo(page, 'admin', state);
    await page.route(`${apiUrl}/boards/*`, async route => {
        if (route.request().method() !== 'DELETE') return route.fallback();
        const id = new URL(route.request().url()).pathname.split('/').pop()!;
        deletes.push(id);
        await gates.get(id)!.held;
        return id === first.id ? route.fulfill({ status: 400, json: { error: 'The first board is in use', statusCode: 400 }, headers: { 'access-control-allow-origin': '*' } }) : route.fallback();
    });
    await page.goto('/information/boards');
    const confirm = page.getByRole('button', { name: 'Delete board' });
    const ask = async (name: string) => {
        await page.getByRole('button', { name: `Options for ${name}` }).click();
        await page.getByRole('menuitem', { name: 'Delete' }).click();
        await expect(page.getByRole('dialog', { name: `Delete the board ${name}?` })).toBeVisible();
    };
    const cancel = () => page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await ask(first.name);
    await confirm.click();
    await expect(confirm).toBeDisabled();
    await cancel();
    await ask(second.name);
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(confirm).toBeDisabled();
    await cancel();
    await ask(first.name);
    await expect(confirm).toBeDisabled();
    await expect(confirm).toHaveAttribute('aria-busy', 'true');
    gates.get(first.id)!.open();
    await expect(page.getByText('The first board is in use')).toBeVisible();
    expect([...deletes].sort()).toEqual([first.id, second.id].sort());
    gates.get(second.id)!.open();
    await expect(page.getByTestId('board-tile')).toHaveCount(7);
});

test('a role delete in progress locks the next dialog without a ring and leaves it open', async ({ page }) => {
    const removal = gate();
    const { state } = await mockCommand(page);
    const other = state.roles.find(role => role.name !== 'Zeus')!;
    await page.route(`${apiUrl}/roles/*`, async route => {
        if (route.request().method() !== 'DELETE') return route.fallback();
        await removal.held;
        return route.fallback();
    });
    await page.goto('/command/roles');
    await page.getByRole('button', { name: 'Delete Zeus', exact: true }).click();
    const confirm = page.getByRole('button', { name: 'Delete role' });
    await confirm.click();
    await expect(confirm).toHaveAttribute('aria-busy', 'true');
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: `Delete ${other.name}`, exact: true }).click();
    await expect(confirm).toBeDisabled();
    await expect(page.locator('button[aria-busy="true"]')).toHaveCount(0);
    removal.open();
    await expect(confirm).toBeEnabled();
    await expect(page.getByRole('dialog', { name: `Delete ${other.name}?` })).toBeVisible();
});

test('retrying the sign-in details keeps its button, busy, until they load', async ({ page }) => {
    const reload = gate();
    let requests = 0;
    await mockProfile(page, { extra: [http.get(`${apiUrl}/passkeys`, async () => { requests += 1; if (requests === 1) return refusal('Not now'); await reload.held; return HttpResponse.json(passkeys); })] });
    await page.goto('/profile');
    const retry = page.getByRole('region', { name: 'Sign-in' }).getByRole('button', { name: 'Try again' });
    await expect(retry).toBeVisible();
    const box = (await retry.boundingBox())!;
    await retry.click();
    await expectOnlyBusy(page, retry, box);
    reload.open();
    await expect(page.getByRole('button', { name: 'Bitwarden options' })).toBeVisible();
    await expect(retry).toHaveCount(0);
    expect(requests).toBe(2);
});

test('refreshing the backups page spins Refresh until both lists arrive', async ({ page }) => {
    const reload = gate();
    let hold = false;
    await adminApi(page, recorder => [
        http.get(`${apiUrl}/backups/runs`, async () => { if (hold) await reload.held; return undefined; }),
        ...adminHandlers(recorder)
    ]);
    await page.goto('/admin/backups');
    const refresh = page.getByRole('button', { name: 'Refresh' });
    await expect(refresh).toBeEnabled();
    const box = (await refresh.boundingBox())!;
    hold = true;
    await refresh.click();
    await expectOnlyBusy(page, refresh, box);
    reload.open();
    await expect(refresh).toBeEnabled();
});
