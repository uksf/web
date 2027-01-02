import { expect, test, type Page } from '@playwright/test';
import { mockInfo } from './info/info-mock';
import { mockApi } from './mock-api';
import { now } from './ops-missions/fixtures';
import { opsData, opsHandlers } from './ops-missions/handlers';

const message = 'The text did not load. Refresh the page to try again.';
const missingFile = { status: 200, contentType: 'text/html', body: '<!doctype html><title>UKSF</title>' };
const editorFile = /\/deps\/quill\.js/;

async function openDocument(page: Page) {
    const { state } = await mockInfo(page, 'member');
    state.docs.content['d-sop'].text = JSON.stringify({ ops: [{ insert: 'Treat the casualty\n' }] });
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
}

async function openCampaignForm(page: Page) {
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData(), []) });
    await page.goto('/operations/campaigns/new');
}

for (const [name, open, shown] of [
    ['a document', openDocument, (page: Page) => page.locator('.ql-editor', { hasText: 'Treat the casualty' })],
    ['a campaign form', openCampaignForm, (page: Page) => page.locator('.ql-editor').first()],
] as const) {
    test(`${name} opened in a tab from before an update refreshes the page and shows the text`, async ({ page }) => {
        let updated = false;
        await page.route(editorFile, route => updated ? route.fallback() : route.fulfill(missingFile));
        await page.route(url => url.pathname === '/', route => {
            updated = true;
            return route.fulfill({ contentType: 'text/html', body: '<script type="module" src="/assets/index-newer123.js"></script>' });
        });
        await open(page);
        await expect(shown(page)).toBeVisible();
        expect(updated).toBe(true);
    });

    test(`${name} says so when the editor cannot load and there is no update`, async ({ page }) => {
        let loads = 0;
        page.on('load', () => { loads += 1; });
        await page.route(editorFile, route => route.fulfill(missingFile));
        await open(page);
        await expect(page.getByText(message).first()).toBeVisible();
        expect(loads).toBe(1);
    });
}
