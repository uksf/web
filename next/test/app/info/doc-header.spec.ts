import { expect, test, type Page } from '@playwright/test';
import { mockInfo } from './info-mock';

async function openLong(page: Page) {
    const { state } = await mockInfo(page, 'member');
    state.docs.content['d-sop'].text = JSON.stringify({ ops: [{ insert: 'Treat the casualty in cover.\n'.repeat(120) }] });
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await expect(page.locator('.ql-editor')).toContainText('Treat the casualty');
}

async function startEditing(page: Page) {
    await page.getByRole('button', { name: 'Edit' }).click();
    await expect(page.locator('.ql-editor[contenteditable="true"] p')).toHaveCount(120);
}

const scrolled = (page: Page) => page.evaluate(() => {
    const header = document.querySelector('.dhd')!;
    const box = header.getBoundingClientRect();
    const line = document.querySelector('.ql-editor p:nth-child(60)')!;
    line.scrollIntoView({ block: 'center' });
    const after = header.getBoundingClientRect();
    const cover = document.elementFromPoint(after.left + 60, after.top + 4);
    return { before: Math.round(box.top), after: Math.round(after.top), main: Math.round(document.querySelector('#main')!.getBoundingClientRect().top), covered: !!cover?.closest('.dhd') };
});

for (const [width, height] of [[1440, 900], [800, 1000]] as const) {
    test(`the title, Save and toolbar stay put while the document scrolls at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await openLong(page);
        const read = await scrolled(page);
        expect(read.after).toBe(read.before);
        await startEditing(page);
        await expect(page.locator('.dhd .rich-text-toolbar')).toBeVisible();
        const edit = await scrolled(page);
        expect(edit.after).toBe(edit.before);
        expect(edit.covered).toBe(true);
        expect(await page.locator('.doc-body').evaluate(body => body.scrollTop)).toBeGreaterThan(500);
        await expect(page.locator('.dhd').getByRole('heading', { name: 'Casualty care SOP' })).toBeInViewport();
        await expect(page.locator('.dhd').getByRole('button', { name: 'Save' })).toBeInViewport();
        await expect(page.locator('.dhd').getByRole('button', { name: 'Bold' })).toBeInViewport();
        const clip = await page.locator('.doc-body').evaluate(body => body.getBoundingClientRect().top - document.querySelector('.dhd')!.getBoundingClientRect().bottom);
        expect(Math.round(clip)).toBe(0);
    });
}

test('the title, Save and toolbar stay at the top on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openLong(page);
    await startEditing(page);
    await expect(page.locator('.dhd .rich-text-toolbar')).toBeVisible();
    const edit = await scrolled(page);
    expect(edit.covered).toBe(true);
    expect(edit.after).toBe(edit.main);
    await expect(page.locator('.dhd').getByRole('button', { name: 'Save' })).toBeInViewport();
    await expect(page.locator('.dhd').getByRole('button', { name: 'Bold' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
