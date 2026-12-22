import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { pastLoas } from './fixtures';
import { personnelMocks } from './personnel-mocks';

const faint = '1px rgba(255, 240, 210, 0.06)';
const none = '1px rgba(0, 0, 0, 0)';
const past = [0, 1, 2, 3].map(index => ({ ...pastLoas[0], id: `past-${index}`, name: `Pte.Past.${index}`, inChainOfCommand: index % 2 === 1 }));

for (const [width, height, direction] of [[1440, 42, 'row'], [768, 42, 'row'], [375, 56, 'column']] as const) {
    test(`past LOA rows a member can and cannot open share one layout at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, { role: 'member', extra: personnelMocks({ past, pastTotal: past.length }).handlers });
        await page.goto('/personnel/loas');
        const list = page.getByRole('region', { name: 'Past LOAs' });
        await expect(list.locator('button.p4r')).toHaveCount(2);
        await expect(list.locator('div.p4r')).toHaveCount(2);
        const rows = await list.locator('.p4r').evaluateAll(items => items.map(item => {
            const style = getComputedStyle(item);
            const [first, second] = [...item.children].map(child => child.getBoundingClientRect());
            const next = item.parentElement!.nextElementSibling?.getBoundingClientRect();
            return {
                direction: second.top >= first.bottom - 1 ? 'column' : 'row',
                height: Math.round(item.getBoundingClientRect().height),
                top: style.borderTopWidth,
                bottom: `${style.borderBottomWidth} ${style.borderBottomColor}`,
                gap: next ? Math.round(next.top - item.getBoundingClientRect().bottom) : 0
            };
        }));
        expect(rows).toEqual([faint, faint, faint, none].map(bottom => ({ direction, height, top: '0px', bottom, gap: 0 })));
    });
}
