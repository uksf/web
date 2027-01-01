import { expect, test, type Page } from '@playwright/test';
import { editDocument, writeBrief } from './editor-pages';
import { mockInfo } from './info/info-mock';
import { mockApi } from './mock-api';
import { now } from './ops-missions/fixtures';
import { opsData, opsHandlers } from './ops-missions/handlers';

async function openLinkedDocument(page: Page, ops: object[]) {
    const { state } = await mockInfo(page, 'member');
    state.docs.content['d-sop'].text = JSON.stringify({ ops });
    await page.goto('/information/docs?folder=f-medical&document=d-sop');
    await page.getByRole('button', { name: 'Edit' }).click();
    await expect(page.locator('.ql-editor[contenteditable="true"] a').first()).toBeVisible();
}

const old = 'https://uk-sf.co.uk/old';
const other = 'https://uk-sf.co.uk/other';
const added = 'https://uk-sf.co.uk/new';
const linkButton = (page: Page) => page.getByRole('button', { name: 'Link', exact: true });

async function placeCursor(page: Page, text: string, offset: number) {
    await page.locator('.ql-editor').evaluate((editor, [words, at]) => {
        const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) if (walker.currentNode.textContent === words) break;
        (editor as HTMLElement).focus();
        getSelection()!.collapse(walker.currentNode, at as number);
    }, [text, offset] as const);
}

const linksIn = (page: Page) => page.locator('.ql-editor a').evaluateAll(links => links.map(link => `${link.textContent} ${link.getAttribute('href')}`));

const bold = [{ insert: 'Read the ', attributes: { link: old } }, { insert: 'rules', attributes: { link: old, bold: true } }, { insert: ' here', attributes: { link: old } }, { insert: '\n' }];
const lines = [{ insert: 'AAA', attributes: { link: old } }, { insert: '\n\n' }, { insert: 'BBB', attributes: { link: old } }, { insert: '\n' }];
const touching = [{ insert: 'AAA', attributes: { link: old } }, { insert: 'BBB', attributes: { link: other } }, { insert: '\n' }];
for (const [name, ops, text, offset, shown, changed, removed] of [
    ['a partly bold link', bold, 'rules', 2, old, [`Read the  ${added}`, `rules ${added}`, ` here ${added}`], []],
    ['a link above another with the same address', lines, 'AAA', 1, old, [`AAA ${added}`, `BBB ${old}`], [`BBB ${old}`]],
    ['the end of a link that touches another', touching, 'AAA', 3, old, [`AAA ${added}`, `BBB ${other}`], [`BBB ${other}`]],
    ['the start of a link that touches another', touching, 'BBB', 0, other, [`AAA ${old}`, `BBB ${added}`], [`AAA ${old}`]],
] as const) {
    test(`changing and removing ${name} edits that link only`, async ({ page }) => {
        await openLinkedDocument(page, [...ops]);
        await placeCursor(page, text, offset);
        await linkButton(page).click();
        await expect(page.getByLabel('Link address')).toHaveValue(shown);
        await page.getByLabel('Link address').fill(added);
        await page.keyboard.press('Enter');
        await expect.poll(() => linksIn(page)).toEqual(changed);
        await linkButton(page).click();
        await expect(page.getByLabel('Link address')).toHaveValue(added);
        await page.getByRole('button', { name: 'Remove link' }).click();
        await expect.poll(() => linksIn(page)).toEqual(removed);
    });
}

test('adding a link at plain text before a link leaves the next link alone', async ({ page }) => {
    await openLinkedDocument(page, [{ insert: 'AAA' }, { insert: 'BBB', attributes: { link: old } }, { insert: '\n' }]);
    await placeCursor(page, 'AAA', 3);
    await linkButton(page).click();
    await expect(page.getByLabel('Link address')).toHaveValue('');
    await page.getByLabel('Link address').fill(added);
    await page.keyboard.press('Enter');
    await expect.poll(() => linksIn(page)).toEqual([`${added} ${added}`, `BBB ${old}`]);
});

test('a cursor on the empty line between two links offers a new link', async ({ page }) => {
    await openLinkedDocument(page, lines);
    await placeCursor(page, 'AAA', 1);
    await page.keyboard.press('ArrowDown');
    await linkButton(page).click();
    await expect(page.getByRole('button', { name: 'Add link' })).toBeVisible();
    await page.getByLabel('Link address').fill(added);
    await page.keyboard.press('Enter');
    await expect.poll(() => linksIn(page)).toEqual([`AAA ${old}`, `${added} ${added}`, `BBB ${old}`]);
});

test('changing a link in one table cell leaves the next cell alone', async ({ page }) => {
    await editDocument(page);
    await page.keyboard.press('End');
    await page.getByRole('button', { name: 'Table', exact: true }).click();
    for (const cell of [0, 1]) {
        await page.locator('.ql-editor td').nth(cell).click();
        await linkButton(page).click();
        await page.getByLabel('Link address').fill(old);
        await page.keyboard.press('Enter');
        await expect(page.locator('.ql-editor td').nth(cell).locator('a')).toHaveAttribute('href', old);
    }
    await placeCursor(page, old, 2);
    await linkButton(page).click();
    await page.getByLabel('Link address').fill(added);
    await page.keyboard.press('Enter');
    await expect.poll(() => linksIn(page)).toEqual([`${old} ${added}`, `${old} ${old}`]);
});

for (const [typed, stored] of [['localhost:3000', 'https://localhost:3000'], ['example.com:8080/x', 'https://example.com:8080/x'], ['mailto:a@example.com', 'mailto:a@example.com'], ['tel:0123', 'tel:0123'], ['sms:0123', 'sms:0123'], ['mailto:123@example.org', 'mailto:123@example.org']] as const) {
    test(`the link address ${typed} is stored as ${stored}`, async ({ page }) => {
        const editor = await writeBrief(page);
        await page.getByRole('button', { name: 'Link', exact: true }).first().click();
        await page.getByLabel('Link address').fill(typed);
        await page.keyboard.press('Enter');
        await expect(editor.locator('a')).toHaveAttribute('href', stored);
    });
}

test('the link box stays inside a phone screen when the toolbar is at the bottom', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await writeBrief(page);
    const button = page.getByRole('button', { name: 'Link', exact: true }).first();
    await page.locator('#main').evaluate(main => { const link = main.querySelector('[aria-label="Link"]')!; main.scrollTop += link.getBoundingClientRect().bottom - main.getBoundingClientRect().bottom + 4; });
    await button.dispatchEvent('click');
    const box = (await page.locator('.link-box').boundingBox())!;
    const from = (await button.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(667);
    expect(box.y + box.height <= from.y || box.y >= from.y + from.height).toBe(true);
});

test('the Docs image button asks for the address in the page', async ({ page }) => {
    const prompts: string[] = [];
    page.on('dialog', dialog => { prompts.push(dialog.message()); void dialog.dismiss(); });
    await editDocument(page);
    await page.keyboard.press('End');
    await page.getByRole('button', { name: 'Image', exact: true }).click();
    await page.getByLabel('Image address').fill('https://uk-sf.co.uk/badge.png');
    await page.getByRole('button', { name: 'Add image' }).click();
    await expect(page.locator('.ql-editor img')).toHaveAttribute('src', 'https://uk-sf.co.uk/badge.png');
    await expect(page.locator('.ql-editor')).toContainText('Treat the casualty');
    expect(prompts).toEqual([]);
});

const badge = 'https://uk-sf.co.uk/badge.png';
for (const source of ['./logo.png', '../logo.png', 'images/badge.png', '/badge.png', badge, 'data:image/gif;base64,R0lGODlhAQABAAAAACw=']) {
    test(`the image address ${source} is stored unchanged`, async ({ page }) => {
        await editDocument(page);
        await page.getByRole('button', { name: 'Image', exact: true }).click();
        await page.getByLabel('Image address').fill(source);
        await page.keyboard.press('Enter');
        await expect(page.locator('.ql-editor img')).toHaveAttribute('src', source);
    });
}

test('an image replaces the selected text, one undo restores it, and Escape leaves it', async ({ page }) => {
    await openLinkedDocument(page, [{ insert: 'left ' }, { insert: 'OLD', attributes: { link: old } }, { insert: ' right\n' }]);
    const text = page.locator('.ql-editor');
    await placeCursor(page, 'OLD', 0);
    for (let key = 0; key < 3; key++) await page.keyboard.press('Shift+ArrowRight');
    const image = page.getByRole('button', { name: 'Image', exact: true });
    await image.click();
    await page.keyboard.press('Escape');
    await expect(text).toHaveText('left OLD right');
    await image.click();
    await page.getByLabel('Image address').fill(badge);
    await page.keyboard.press('Enter');
    await expect(text.locator('img')).toHaveCount(1);
    await expect(text).toHaveText('left  right');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(text.locator('img')).toHaveCount(0);
    await expect(text).toHaveText('left OLD right');
});

test('undo straight after opening a document keeps its text', async ({ page }) => {
    await editDocument(page);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(page.locator('.ql-editor')).toHaveText('Treat the casualty');
    await page.keyboard.type('Move');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(page.locator('.ql-editor')).toHaveText('Treat the casualty');
});

test('typing after changing a link from the cursor keeps the link text', async ({ page }) => {
    await openLinkedDocument(page, [{ insert: 'Read the rules', attributes: { link: old } }, { insert: '\n' }]);
    await placeCursor(page, 'Read the rules', 4);
    await linkButton(page).click();
    await page.getByLabel('Link address').fill(added);
    await page.keyboard.press('Enter');
    await page.keyboard.type('!');
    await expect(page.locator('.ql-editor')).toHaveText('Read the rules!');
});

test('undo straight after opening a saved brief keeps its text', async ({ page }) => {
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData(), []) });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    const brief = page.locator('.ql-editor').first();
    await expect(brief).not.toHaveText('');
    const text = await brief.textContent();
    await brief.click();
    await page.keyboard.press('ControlOrMeta+z');
    await expect(brief).toHaveText(text!);
});
