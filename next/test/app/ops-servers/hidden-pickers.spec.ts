import { expect, test, type Locator } from '@playwright/test';
import { mockApi } from '../mock-api';
import { npcsHandlers } from './npcs-fixtures';
import { openServers } from './setup';

const size = (input: Locator) => input.evaluate(element => { const box = element.getBoundingClientRect(); return [box.width, box.height]; });

test('the servers mission picker stays a 1px hidden input and the upload button opens it', async ({ page }) => {
    await openServers(page, 'admin');
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<style>.vh:not(.app-shell){height:1388px!important}</style>'));
    const input = page.getByLabel('Mission files');
    expect(await size(input)).toEqual([1, 1]);
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /Upload missions/ }).click();
    expect((await chooser).isMultiple()).toBe(true);
});

test('the NPC sample pickers stay 1px hidden inputs', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-12T20:00:00Z'));
    await mockApi(page, { role: 'admin', extra: npcsHandlers({}, []) });
    await page.goto('/operations/npcs?voice=radio_operator');
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<style>.vh:not(.app-shell){height:1388px!important}</style>'));
    expect(await size(page.getByLabel('Mood recording'))).toEqual([1, 1]);
    await page.goto('/operations/npcs?upload=1');
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<style>.vh:not(.app-shell){height:1388px!important}</style>'));
    expect(await size(page.locator('#ops-voice-file'))).toEqual([1, 1]);
});
