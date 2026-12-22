import { expect, test, type Page } from '@playwright/test';
import { compareElements, elements } from './gate-utils';

const board = (id: string, reference: string, radius: number, marker: string) =>
    `<div class="vh"><svg width="22" height="22"><clipPath id="${id}"><circle data-dc-tpl="${marker}" cx="11" cy="11" r="${radius}"></circle></clipPath><g clip-path="url(#${reference})"><rect width="22" height="22"></rect></g></svg></div>`;

async function snapshot(page: Page, id: string, reference: string, radius: number, marker = '1') {
    await page.setContent(board(id, reference, radius, marker));
    return (await elements(page, true)).filter(item => item.tag === 'g');
}

test('the same clip shape under another id is not a style difference', async ({ page }) => {
    const original = await snapshot(page, 'fc', 'fc', 10);
    expect(compareElements(original, await snapshot(page, 'own', 'own', 10, '2'), false)).toEqual([]);
});

test('another clip shape under the same id is a style difference', async ({ page }) => {
    const original = await snapshot(page, 'fc', 'fc', 10);
    expect(compareElements(original, await snapshot(page, 'fc', 'fc', 5), false).join()).toContain('clip-path');
});

test('a clip reference with no target is a style difference', async ({ page }) => {
    const original = await snapshot(page, 'fc', 'fc', 10);
    expect(compareElements(original, await snapshot(page, 'fc', 'gone', 10), false).join()).toContain('clip-path');
});
