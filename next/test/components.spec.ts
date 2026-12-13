import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('button heights follow pick 8B', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/_gallery', 1280, 900, false);
    const height = (variant: string) => page.locator(`.ui-btn.${variant}`).first().evaluate(element => getComputedStyle(element).height);
    expect(await height('hero')).toBe('42px');
    expect(await height('primary')).toBe('36px');
    expect(await height('quiet')).toBe('36px');
    expect(await height('danger')).toBe('36px');
    expect(await height('danger-fill')).toBe('36px');
    await context.close();
});

test('phone section tabs keep the active tab in view', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/_gallery', 375, 900, false);
    const row = page.locator('.ui-gallery-tabs .ui-tabs');
    const active = row.locator('[aria-selected="true"]');
    await expect(active).toHaveText('Training');
    const box = await active.evaluate(element => {
        const scroller = element.parentElement!;
        const tab = element.getBoundingClientRect();
        const frame = scroller.getBoundingClientRect();
        return { tabLeft: tab.left, tabRight: tab.right, boxLeft: frame.left, boxRight: frame.right, scroll: scroller.scrollLeft, client: scroller.clientWidth, scrollWidth: scroller.scrollWidth };
    });
    const inside = box.tabLeft >= box.boxLeft - 1 && box.tabRight <= box.boxRight + 1;
    expect(inside, JSON.stringify(box)).toBe(true);
    await context.close();
});
