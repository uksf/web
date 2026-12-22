import { expect, test, type Locator } from '@playwright/test';
import { adminApi } from './admin-mocks';

type Reach = { scroll: number; first: boolean; last: boolean; active: boolean; fadeLeft: boolean };

function inside(nav: Locator, at: 'load' | 'start' | 'end') {
    return nav.evaluate((el, edge) => {
        if (edge === 'start') el.scrollLeft = 0;
        if (edge === 'end') el.scrollLeft = el.scrollWidth;
        const box = el.getBoundingClientRect();
        const shown = (tab: Element | null) => {
            if (!tab) return false;
            const rect = tab.getBoundingClientRect();
            return rect.left >= box.left - 0.5 && rect.right <= box.right + 0.5;
        };
        const tabs = el.querySelectorAll('a');
        return {
            scroll: Math.round(el.scrollLeft),
            first: shown(tabs[0]),
            last: shown(tabs[tabs.length - 1]),
            active: shown(el.querySelector('a.on')),
            fadeLeft: el.classList.contains('fade-left')
        };
    }, at) as Promise<Reach>;
}

for (const [name, path] of [['Variables', '/admin/variables'], ['Channels', '/admin/channels'], ['Resources', '/admin/resources'], ['Lifecycle', '/admin/lifecycle']]) {
    for (const width of [1000, 800, 640]) {
        test(`admin ${name} tabs at ${width}px reach both ends and show the active tab on load`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await adminApi(page, () => []);
            await page.goto(path);
            const nav = page.getByRole('navigation', { name: 'Admin' });
            await expect(nav.getByRole('link', { name })).toHaveClass('on');
            const load = await inside(nav, 'load');
            expect(load.active, `${name} ${width} active tab on load ${JSON.stringify(load)}`).toBe(true);
            expect(load.fadeLeft, `${name} ${width} left fade on load ${JSON.stringify(load)}`).toBe(load.scroll > 1);
            const start = await inside(nav, 'start');
            expect(start.first, `${name} ${width} first tab at start ${JSON.stringify(start)}`).toBe(true);
            const end = await inside(nav, 'end');
            expect(end.last, `${name} ${width} last tab at end ${JSON.stringify(end)}`).toBe(true);
        });
    }
}
