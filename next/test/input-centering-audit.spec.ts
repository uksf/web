import { expect, test } from '@playwright/test';
import { sections } from './manifest';
import { renderPage } from './render';

for (const section of sections) test(`${section.id} single-line input centering`, async ({ browser }) => {
    test.setTimeout(900_000);
    const errors: string[] = [];
    for (const board of section.boards) {
        const { page, context } = await renderPage(browser, board.route, board.width, board.height, false);
        try {
            const inputs = await page.locator('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file])').evaluateAll(nodes => nodes.map(node => {
                const input = node as HTMLInputElement;
                const style = getComputedStyle(input);
                const rect = input.getBoundingClientRect();
                return { name: input.getAttribute('aria-label') || input.placeholder || input.type, visible: rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none', top: parseFloat(style.paddingTop) + parseFloat(style.borderTopWidth), bottom: parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth) };
            }));
            const visible = inputs.filter(input => input.visible);
            console.log(`${board.id}: ${visible.length} visible single-line inputs`);
            errors.push(...visible.filter(input => input.top !== input.bottom).map(input => `${board.id}: ${input.name}: top ${input.top}, bottom ${input.bottom}`));
        } finally { await context.close(); }
    }
    expect(errors).toEqual([]);
});
