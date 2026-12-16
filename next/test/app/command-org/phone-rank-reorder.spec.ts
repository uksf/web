import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

test('touch controls move a rank and retain the saved order after reload', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
    const page = await context.newPage();
    const { state, writes } = await mockCommand(page);
    const [first, second] = state.ranks;
    await page.goto('/command/ranks');
    await page.getByRole('button', { name: `Move ${first.name} down` }).tap();
    await expect.poll(() => (writes().find(write => write.path === '/ranks/order')?.body as { id: string }[] | undefined)?.slice(0, 2).map(rank => rank.id)).toEqual([second.id, first.id]);
    await page.reload();
    const rows = page.getByTestId('ranks').locator('.r7l > div');
    await expect(rows.nth(0)).toContainText(second.name);
    await expect(rows.nth(1)).toContainText(first.name);
    await context.close();
});
