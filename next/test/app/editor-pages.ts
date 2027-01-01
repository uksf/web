import { expect, type Page } from '@playwright/test';
import { mockApi } from './mock-api';
import { mockInfo } from './info/info-mock';
import { now } from './ops-missions/fixtures';
import { opsData, opsHandlers } from './ops-missions/handlers';

export async function editDocument(page: Page) {
    const { state } = await mockInfo(page, 'member');
    state.docs.content['d-sop'].text = JSON.stringify({ ops: [{ insert: 'Treat the casualty\n' }] });
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('button', { name: 'Edit' }).click();
    const line = page.locator('.ql-editor[contenteditable="true"] p');
    await line.click({ clickCount: 3 });
    return line;
}

export async function writeBrief(page: Page) {
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData(), []) });
    await page.goto('/operations/campaigns/new');
    const editor = page.locator('.ql-editor').first();
    await editor.click();
    await page.keyboard.type('Cross the lake');
    await page.keyboard.press('ControlOrMeta+a');
    return editor;
}
