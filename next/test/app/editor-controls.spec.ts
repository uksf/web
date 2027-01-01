import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './mock-api';
import { mockInfo } from './info/info-mock';
import { now } from './ops-missions/fixtures';
import { opsData, opsHandlers } from './ops-missions/handlers';

async function choose(page: Page, menu: string, option: string) {
    await page.getByRole('combobox', { name: menu, exact: true }).first().click();
    await page.getByRole('option', { name: option, exact: true }).click();
}

async function editDocument(page: Page) {
    const { state } = await mockInfo(page, 'member');
    state.docs.content['d-sop'].text = JSON.stringify({ ops: [{ insert: 'Treat the casualty\n' }] });
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('button', { name: 'Edit' }).click();
    const line = page.locator('.ql-editor[contenteditable="true"] p');
    await line.click({ clickCount: 3 });
    return line;
}

async function writeBrief(page: Page) {
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData(), []) });
    await page.goto('/operations/campaigns/new');
    const editor = page.locator('.ql-editor').first();
    await editor.click();
    await page.keyboard.type('Cross the lake');
    await page.keyboard.press('ControlOrMeta+a');
    return editor;
}

test('Docs text colour, highlight and alignment change the selected text and can be undone', async ({ page }) => {
    const line = await editDocument(page);
    await choose(page, 'Text colour', 'Red');
    await expect(line.locator('[style*=color]')).toHaveCSS('color', 'rgb(224, 115, 106)');
    await choose(page, 'Highlight colour', 'Blue');
    await expect(line.locator('[style*=background]')).toHaveCSS('background-color', 'rgb(34, 64, 92)');
    await choose(page, 'Alignment', 'Centre');
    await expect(line).toHaveCSS('text-align', 'center');
    await choose(page, 'Text colour', 'Default');
    await choose(page, 'Highlight colour', 'None');
    await choose(page, 'Alignment', 'Left');
    await expect(line.locator('[style]')).toHaveCount(0);
    await expect(line).not.toHaveCSS('text-align', 'center');
});

test('the brief text style writes a heading and follows the cursor', async ({ page }) => {
    const editor = await writeBrief(page);
    await choose(page, 'Text style', 'Heading');
    await expect(editor.locator('h3')).toHaveText('Cross the lake');
    await expect(page.getByRole('combobox', { name: 'Text style' }).first()).toContainText('Heading');
    await expect(editor).toBeFocused();
    await choose(page, 'Text style', 'Normal text');
    await expect(editor.locator('h3')).toHaveCount(0);
    await expect(editor.locator('p')).toHaveText('Cross the lake');
});

test('the brief toolbar shows the format at the cursor after it moves', async ({ page }) => {
    await writeBrief(page);
    const italic = page.getByRole('button', { name: 'italic' }).first();
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Shift+ArrowLeft');
    await italic.click();
    await page.keyboard.press('Home');
    await expect(italic).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('End');
    await expect(italic).toHaveAttribute('aria-pressed', 'true');
});

test('the brief more menu formats and clears the selected text', async ({ page }) => {
    const editor = await writeBrief(page);
    await choose(page, 'More formatting', 'Underline');
    await expect(editor.locator('u')).toHaveText('Cross the lake');
    await choose(page, 'More formatting', 'Quote');
    await expect(editor.locator('blockquote')).toHaveText('Cross the lake');
    await choose(page, 'More formatting', 'Clear formatting');
    await expect(editor.locator('u, blockquote')).toHaveCount(0);
});

for (const width of [1440, 375]) {
    test(`the full brief editor covers the page and closes with Escape at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        const editor = await writeBrief(page);
        await page.getByRole('button', { name: 'Open full editor' }).first().click();
        const box = page.locator('.dx.full');
        expect(await box.boundingBox()).toEqual({ x: 0, y: 0, width, height: 800 });
        for (const [x, y] of [[10, 10], [width - 20, 790]]) expect(await page.evaluate(([left, top]) => !!document.elementFromPoint(left, top)?.closest('.dx.full'), [x, y])).toBe(true);
        await choose(page, 'Text style', 'Heading');
        await page.screenshot({ path: test.info().outputPath(`full-${width}.png`) });
        await page.keyboard.press('Escape');
        await expect(box).toHaveCount(0);
        await expect(editor.locator('h3')).toHaveText('Cross the lake');
    });
}

const editors = [['Docs', editDocument, 'Treat the casualty'], ['brief', writeBrief, 'Cross the lake']] as const;
for (const [name, open, words] of editors) {
    test(`the ${name} link button adds, changes and removes a link without a browser prompt`, async ({ page }) => {
        const prompts: string[] = [];
        page.on('dialog', dialog => { prompts.push(dialog.message()); void dialog.dismiss(); });
        await open(page);
        const text = page.locator('.ql-editor').first();
        const button = page.getByRole('button', { name: 'Link', exact: true }).first();
        const address = page.getByLabel('Link address');
        await button.click();
        await expect(address).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(address).toHaveCount(0);
        await expect(text.locator('a')).toHaveCount(0);
        await button.click();
        await address.fill('uk-sf.co.uk/rules');
        await page.keyboard.press('Enter');
        await expect(text.locator('a')).toHaveText(words);
        await expect(text.locator('a')).toHaveAttribute('href', 'https://uk-sf.co.uk/rules');
        await page.keyboard.press('End');
        await page.keyboard.press('ArrowLeft');
        await button.click();
        await expect(address).toHaveValue('https://uk-sf.co.uk/rules');
        await address.fill('https://example.com/a');
        await page.getByRole('button', { name: 'Save link' }).click();
        await expect(text.locator('a')).toHaveAttribute('href', 'https://example.com/a');
        await expect(text.locator('a')).toHaveText(words);
        await button.click();
        await page.getByRole('button', { name: 'Remove link' }).click();
        await expect(text.locator('a')).toHaveCount(0);
        await expect(text).toContainText(words);
        await page.keyboard.press('End');
        await button.click();
        await address.fill('https://example.com/b');
        await page.getByRole('button', { name: 'Add link' }).click();
        await expect(text.locator('a')).toHaveText('https://example.com/b');
        await page.keyboard.press('ControlOrMeta+a');
        await button.click();
        await address.fill('javascript:alert(1)');
        await page.keyboard.press('Enter');
        await expect(text.locator('a').first()).toHaveAttribute('href', 'about:blank');
        expect(prompts).toEqual([]);
    });
}

test('the full brief editor takes focus from another field and closes with Escape', async ({ page }) => {
    await writeBrief(page);
    await page.locator('#main input').first().focus();
    await page.getByRole('button', { name: 'Open full editor' }).first().click();
    await expect(page.locator('.dx.full .ql-editor')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.dx.full')).toHaveCount(0);
});
