import { expect, test, type Locator, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { gate, holdWrites, spinning } from './busy-gate';
import { mockCommand } from './command-org/command-mock';
import { apiUrl, mockApi } from './mock-api';
import { now } from './modpack/fixtures';
import { mockModpack } from './modpack/mock-modpack';
import { opsData, opsHandlers } from './ops-missions/handlers';
import { npcsHandlers } from './ops-servers/npcs-fixtures';
import { fixedNow, serversHandlers } from './ops-servers/servers-fixtures';

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

async function sentFormKeepsItsRing(page: Page, sent: Locator, other: { open: () => Promise<void>; form: Locator; button: string }, write: { open: () => void }) {
    await expect(sent).toHaveAttribute('aria-busy', 'true');
    await other.open();
    const submit = other.form.getByRole('button', { name: other.button, exact: true });
    await expect(submit).toBeDisabled();
    expect(await spinning(page)).toEqual([]);
    write.open();
    await expect(submit).toBeEnabled();
    await expect(other.form).toBeVisible();
}

test('a held rank save leaves the rank opened next without a ring and still open', async ({ page }) => {
    await mockCommand(page);
    const write = await holdWrites(page, `${apiUrl}/ranks`, 'PATCH');
    await page.goto('/command/ranks');
    const edit = async (name: string, abbreviation: string) => {
        await page.getByRole('button', { name: `Edit ${name}`, exact: true }).click();
        await page.getByRole('form', { name: `Edit ${name}` }).getByLabel('Abbreviation').fill(abbreviation);
    };
    await edit('Corporal', 'Cpl2');
    const save = page.getByRole('form').getByRole('button', { name: 'Save' });
    await save.click();
    await sentFormKeepsItsRing(page, save, { open: () => edit('Brigadier', 'Brig2'), form: page.getByRole('form', { name: 'Edit Brigadier' }), button: 'Save' }, write);
    await expect(page.getByTestId('rank-row').filter({ hasText: 'Cpl2' })).toHaveCount(1);
});

test('cancelling and reopening the same role does not hand it the old ring or close it', async ({ page }) => {
    await mockCommand(page);
    const write = await holdWrites(page, `${apiUrl}/roles`, 'PATCH');
    await page.goto('/command/roles');
    const form = page.getByRole('form', { name: 'Edit Gunner' });
    const edit = async (name: string) => {
        await page.getByRole('button', { name: 'Edit Gunner', exact: true }).click();
        await form.getByLabel('Role name').fill(name);
    };
    await edit('Machine Gunner');
    await form.getByRole('button', { name: 'Save' }).click();
    const save = form.getByRole('button', { name: 'Save' });
    await expect(save).toHaveAttribute('aria-busy', 'true');
    await form.getByRole('button', { name: 'Cancel' }).click();
    await edit('Heavy Gunner');
    await expect(save).toBeDisabled();
    expect(await spinning(page)).toEqual([]);
    write.open();
    const reopened = page.getByRole('form', { name: 'Edit Machine Gunner' }).or(form);
    await expect(reopened.getByRole('button', { name: 'Save' })).toBeEnabled();
    await expect(reopened.getByLabel('Role name')).toHaveValue('Heavy Gunner');
});

test('a held training save does not spin or close the category form', async ({ page }) => {
    const { state } = await mockCommand(page);
    const training = state.trainings[0];
    const write = await holdWrites(page, `${apiUrl}/trainings`, 'PATCH');
    await page.goto('/command/training');
    await page.getByRole('button', { name: `Edit ${training.name}`, exact: true }).click();
    const form = page.getByRole('form', { name: `Edit ${training.name}` });
    await form.getByRole('textbox').first().fill('Renamed training');
    const save = form.getByRole('button', { name: 'Save' });
    await save.click();
    const category = page.getByRole('form', { name: 'New category' });
    const open = async () => {
        await page.getByRole('button', { name: 'Add category' }).click();
        await category.getByLabel('Category name').fill('Jungle');
        await expect(category.getByRole('button', { name: 'Add' })).toBeDisabled();
        expect(await spinning(page)).not.toContain('Add');
        if (await form.count()) await form.getByRole('button', { name: 'Cancel' }).click();
    };
    await sentFormKeepsItsRing(page, save, { open, form: category, button: 'Add' }, write);
});

test('a held category rename leaves the category opened next alone', async ({ page }) => {
    await mockCommand(page);
    const write = await holdWrites(page, `${apiUrl}/training-categories/*`, 'PATCH');
    await page.goto('/command/training');
    const rename = async (from: string, to: string) => {
        await page.getByRole('button', { name: `Rename ${from}` }).click();
        await page.getByRole('form', { name: `Rename ${from}` }).getByLabel('Category name').fill(to);
    };
    await rename('Medical', 'Medicine');
    const save = page.getByRole('form', { name: 'Rename Medical' }).getByRole('button', { name: 'Save' });
    await save.click();
    await sentFormKeepsItsRing(page, save, { open: () => rename('Aviation', 'Flying'), form: page.getByRole('form', { name: 'Rename Aviation' }), button: 'Save' }, write);
});

test('a held unit save leaves the unit opened next without a ring and still open', async ({ page }) => {
    await mockCommand(page);
    const write = await holdWrites(page, `${apiUrl}/units/*`, 'PUT');
    await page.goto('/command/units');
    const edit = async (name: string) => {
        await page.getByRole('button', { name, exact: true }).click();
        await page.getByRole('form', { name: `Edit ${name}` }).getByLabel('Unit icon').fill('new.png');
    };
    await edit('Air Troop');
    const save = page.getByRole('form', { name: 'Edit Air Troop' }).getByRole('button', { name: 'Save' });
    await save.click();
    await sentFormKeepsItsRing(page, save, { open: () => edit('Sabre Squadron'), form: page.getByRole('form', { name: 'Edit Sabre Squadron' }), button: 'Save' }, write);
    await expect(page.getByRole('form', { name: 'Edit Sabre Squadron' }).getByLabel('Unit icon')).toHaveValue('new.png');
});

test('a held campaign save does not spin Delete campaign', async ({ page }) => {
    const write = gate();
    await mockApi(page, { role: 'admin', extra: [http.put(`${apiUrl}/campaigns`, write.ok), ...opsHandlers(opsData())] });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    await page.getByLabel('Name', { exact: true }).fill('Kestrel Two');
    await page.getByRole('button', { name: /Save$/ }).click();
    await expect.poll(() => spinning(page)).toEqual(['Save']);
    await page.getByRole('button', { name: 'Delete campaign' }).click();
    const confirm = page.getByRole('dialog').getByRole('button', { name: 'Delete campaign' });
    await expect(confirm).toBeDisabled();
    await expect(confirm).not.toHaveAttribute('aria-busy');
    write.open();
});

test('a held mission file delete leaves the next file dialog open and without a ring', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    const write = await holdWrites(page, `${apiUrl}/missions/*`, 'DELETE');
    await page.goto('/operations/missions');
    await page.getByRole('button', { name: 'Delete kr_iron_wake_3' }).click();
    const confirm = page.getByRole('dialog').getByRole('button', { name: 'Delete mission file' });
    await confirm.click();
    await expect(confirm).toHaveAttribute('aria-busy', 'true');
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Delete PATCHINGTEST' }).click();
    await expect(confirm).toBeDisabled();
    expect(await spinning(page)).toEqual([]);
    write.open();
    await expect(confirm).toBeEnabled();
    await expect(page.getByRole('dialog')).toContainText('PATCHINGTEST');
});

test('a held install does not spin or close an Install dialog opened after it', async ({ page }) => {
    await page.clock.setFixedTime(now);
    const write = gate();
    await mockModpack(page, 'admin', undefined, [http.post(`${apiUrl}/workshop`, write.ok)]);
    await page.goto('/modpack/workshop');
    const install = page.getByRole('dialog').getByRole('button', { name: 'Install' });
    const fill = async (id: string) => {
        await page.getByRole('button', { name: 'Install mod' }).click();
        await page.getByRole('dialog').getByRole('textbox').first().fill(id);
    };
    await fill('111');
    await install.click();
    await expect(install).toHaveAttribute('aria-busy', 'true');
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await fill('222');
    await expect(install).toBeDisabled();
    expect(await spinning(page)).toEqual([]);
    write.open();
    await expect(install).toBeEnabled();
    await expect(page.getByRole('dialog').getByRole('textbox').first()).toHaveValue('222');
});

test('Play spins until its sample arrives and can still be stopped', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: npcsHandlers({}, []) });
    const sample = await holdWrites(page, `${apiUrl}/npcvoices/*/sample`, 'GET');
    await page.goto('/operations/npcs?voice=farid');
    const detail = page.getByTestId('voice-detail');
    await detail.getByRole('button', { name: 'Play Angry' }).click();
    const stop = detail.getByRole('button', { name: 'Stop Angry' });
    await expect(stop).toHaveAttribute('aria-busy', 'true');
    expect(await spinning(page)).toEqual(['Stop Angry']);
    await stop.click();
    await expect(detail.getByRole('button', { name: 'Play Angry' })).not.toHaveAttribute('aria-busy');
    await detail.getByRole('button', { name: 'Play Sad' }).click();
    expect(await spinning(page)).toEqual(['Stop Sad']);
    sample.open();
    await expect.poll(() => spinning(page)).toEqual([]);
});

test('Reconnect spins until the live connection attempt settles, not only the server list', async ({ page }) => {
    const connection = gate();
    let hold = false;
    let attempts = 0;
    await page.clock.setFixedTime(fixedNow);
    const negotiate = http.post(`${apiUrl}/hub/servers/negotiate`, async () => {
        if (!hold) return new HttpResponse(null, { status: 503 });
        attempts += 1;
        await connection.held;
        return undefined;
    });
    await mockApi(page, { role: 'admin', extra: [negotiate, ...serversHandlers({}, [])] });
    await page.goto('/operations/servers');
    await expect(page.getByTestId('server-detail')).toBeVisible();
    await page.clock.setFixedTime(new Date(new Date(fixedNow).getTime() + 5000));
    await page.waitForTimeout(1200);
    await page.clock.setFixedTime(new Date(new Date(fixedNow).getTime() + 15000));
    const reconnect = page.getByRole('button', { name: 'Reconnect', exact: true });
    await expect(reconnect).toBeVisible();
    const listed = page.waitForResponse(response => new URL(response.url()).pathname === '/gameservers');
    hold = true;
    await reconnect.click();
    await (await listed).finished();
    await expect.poll(() => attempts).toBe(1);
    await page.waitForTimeout(300);
    await expect(reconnect).toHaveAttribute('aria-busy', 'true');
    connection.open();
    await expect(page.locator('button[aria-busy="true"]')).toHaveCount(0);
});

test('a campaign delete says it is counting until the counts arrive', async ({ page }) => {
    await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    const open = page.getByRole('button', { name: 'Delete campaign' });
    await expect(open).toBeVisible();
    await page.waitForLoadState('networkidle');
    const read = await holdWrites(page, `${apiUrl}/campaigns/c-kestrel/operations`, 'GET');
    await open.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Counting what this deletes.');
    read.open();
    await expect(dialog).toContainText(/This deletes \d+ operations?/);
});
