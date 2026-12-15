import { expect, test, type Page } from '@playwright/test';
import { mockApi, type Role } from '../mock-api';
import { npcsHandlers, wav, type NpcsMock } from './npcs-fixtures';
import type { Call } from './servers-fixtures';

async function openNpcs(page: Page, options: NpcsMock = {}, path = '/operations/npcs', role: Role = 'admin') {
    const calls: Call[] = [];
    await page.clock.setFixedTime(new Date('2026-12-12T20:00:00Z'));
    const mock = await mockApi(page, { role, extra: npcsHandlers(options, calls) });
    await page.goto(path);
    return { calls, requests: mock.calls };
}

test('superadmins see the voices grouped by base voice with their mood states', async ({ page }) => {
    const { requests } = await openNpcs(page);
    const list = page.getByTestId('voice-list');
    await expect(list.getByRole('link')).toHaveText([/Upload voice/, /Dmitri/, /Farid/, /Hassan/, /Radio operator/, /The Elder/, /village_chief/]);
    await expect(list.getByRole('link', { name: /Dmitri/ })).toContainText('1 ready1 failed2 generating1 missing');
    expect(requests).toEqual(expect.arrayContaining(['GET /npcvoices', 'GET /npcvoices/dmitri/job']));
    const detail = page.getByTestId('voice-detail');
    await expect(detail).toContainText('Dmitri');
    await expect(detail).toContainText('1 of 5 ready');
    await expect(detail).toContainText('Voice generator offline');
    await list.getByRole('link', { name: /Radio operator/ }).click();
    await expect(page).toHaveURL(/voice=radio_operator/);
    await expect(detail).toContainText('Radio operator');
    await expect(detail.getByRole('button', { name: /Generate$/ })).toHaveCount(4);
});

test('the filter narrows the voices and shows the no-match state', async ({ page }) => {
    await openNpcs(page);
    await page.getByLabel('Filter voices').fill('far');
    await expect(page.getByTestId('voice-list').getByRole('link')).toHaveText([/Upload voice/, /Farid/]);
    await page.getByLabel('Filter voices').fill('zzz');
    await expect(page.getByText('No voices match "zzz"')).toBeVisible();
});

test('generate missing posts the moods and a failure shows a retry banner', async ({ page }) => {
    const { calls } = await openNpcs(page, { failGenerate: true }, '/operations/npcs?voice=radio_operator');
    await page.getByTestId('voice-detail').getByRole('button', { name: 'Generate missing' }).click();
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/npcvoices/radio_operator/generate-moods', body: { moods: [] } }]);
    const banner = page.getByRole('alert');
    await expect(banner).toContainText('Mood generation could not start');
    await expect(banner).toContainText('The voice generator is offline');
    await banner.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => calls.length).toBe(2);
    await page.getByRole('alert').getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('one mood regenerates on its own', async ({ page }) => {
    const { calls } = await openNpcs(page, {}, '/operations/npcs?voice=farid');
    await page.getByTestId('voice-detail').getByRole('button', { name: 'Regenerate' }).nth(1).click();
    await expect.poll(() => calls).toEqual([{ method: 'POST', path: '/npcvoices/farid/generate-moods', body: { moods: ['angry'] } }]);
});

test('uploading a voice sends the sample and name, then generates all moods', async ({ page }) => {
    const { calls } = await openNpcs(page);
    await page.getByTestId('voice-list').getByRole('link', { name: /Upload voice/ }).click();
    const form = page.getByRole('form', { name: 'Upload voice' });
    await form.getByLabel('Source sample').setInputFiles({ name: 'short.wav', mimeType: 'audio/wav', buffer: wav(2) });
    await expect(form).toContainText('Too short (2.0 s). Use 3 to 15 seconds');
    await expect(form.getByRole('button', { name: 'Upload' })).toBeDisabled();
    await form.getByLabel('Source sample').setInputFiles({ name: 'ivanov.wav', mimeType: 'audio/wav', buffer: wav(5) });
    await form.getByLabel('Name').fill('Farid');
    await expect(form).toContainText('Already in use. Pick another name');
    await form.getByLabel('Name').fill('Sergeant Ivanov');
    await expect(form).toContainText('sergeant_ivanov');
    await expect(form).toContainText('Free to use');
    await form.getByRole('button', { name: 'Upload' }).click();
    await expect.poll(() => calls).toEqual([
        { method: 'POST', path: '/npcvoices', body: { sample: 'ivanov.wav', displayName: 'Sergeant Ivanov' } },
        { method: 'POST', path: '/npcvoices/sergeant_ivanov/generate-moods', body: { moods: [] } }
    ]);
    await expect(page).toHaveURL(/voice=sergeant_ivanov/);
});

test('the phone upload form keeps its actions inline and the file chooser on its own row', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 1000 });
    await openNpcs(page, {}, '/operations/npcs?upload=1');
    const form = page.getByRole('form', { name: 'Upload voice' });
    const actions = form.locator('.ft4');
    const chooser = form.getByText('Choose WAV');
    const sample = form.getByText('No file chosen');
    await expect(actions).toHaveCSS('position', 'static');
    await expect(actions).toHaveCSS('justify-content', 'flex-end');
    expect((await chooser.boundingBox())!.y).toBeGreaterThan((await sample.boundingBox())!.y);
});

test('an upload the API rejects shows its error', async ({ page }) => {
    await openNpcs(page, { uploadError: 'A voice with that ID already exists' }, '/operations/npcs?upload=1');
    const form = page.getByRole('form', { name: 'Upload voice' });
    await form.getByLabel('Source sample').setInputFiles({ name: 'ivanov.wav', mimeType: 'audio/wav', buffer: wav(5) });
    await form.getByRole('checkbox', { name: /Generate all five moods/ }).click();
    await form.getByRole('button', { name: 'Upload' }).click();
    await expect(form.getByRole('alert')).toHaveText('A voice with that ID already exists');
});

test('deleting a voice asks first, then deletes it', async ({ page }) => {
    const { calls } = await openNpcs(page, {}, '/operations/npcs?voice=hassan');
    await page.getByTestId('voice-detail').getByRole('button', { name: 'Delete voice' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Deletes Hassan and its 5 moods');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page.getByTestId('voice-detail').getByRole('button', { name: 'Delete voice' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete voice' }).click();
    await expect.poll(() => calls.map(call => `${call.method} ${call.path}`)).toEqual(['DELETE /npcvoices/id-hassan']);
});

test('the page is for superadmins only', async ({ page }) => {
    await openNpcs(page, {}, '/operations/npcs', 'member');
    await expect(page).toHaveURL(/\/operations\/aar/);
});

test('the phone list opens a voice with its mood menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openNpcs(page);
    await page.getByTestId('voice-list').getByRole('link', { name: /Dmitri/ }).click();
    const detail = page.getByTestId('voice-detail');
    await detail.getByRole('button', { name: 'Sad actions' }).click();
    await expect(page.getByRole('menu', { name: 'Sad actions' }).getByRole('menuitem')).toHaveText(['Try again', 'Upload own']);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
});
