import { expect, type Locator } from '@playwright/test';

export async function expectRunningDots(status: Locator) {
    await expect(status).toBeVisible();
    const dots = await status.locator('i').evaluateAll(items => items.map(item => {
        const box = item.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        const style = getComputedStyle(item);
        return { width: box.width, height: box.height, onTop: hit === item, painted: style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.visibility === 'visible' };
    }));
    expect(dots).toEqual(Array.from({ length: 3 }, () => ({ width: 4, height: 4, onTop: true, painted: true })));
}
