import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { opsData, opsHandlers } from './handlers';

for (const width of [375, 1200]) {
    test(`arrow keys move between the active and archived files at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await mockApi(page, { role: 'admin', extra: opsHandlers(opsData()) });
        await page.goto('/operations/missions');
        const group = page.getByRole('radiogroup', { name: 'Mission files' });
        const active = group.getByRole('radio', { name: /Active/ });
        const archived = group.getByRole('radio', { name: /Archived/ });
        await active.focus();
        await page.keyboard.press('ArrowRight');
        await expect(archived).toBeFocused();
        await expect(archived).toHaveAttribute('aria-checked', 'true');
        await expect(page).toHaveURL(/view=archived/);
        await expect(archived).toHaveAttribute('tabindex', '0');
        await expect(active).toHaveAttribute('tabindex', '-1');
        await page.keyboard.press('ArrowLeft');
        await expect(active).toBeFocused();
        await expect(active).toHaveAttribute('aria-checked', 'true');
        await expect(page).not.toHaveURL(/view=archived/);
    });
}
