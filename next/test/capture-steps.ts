import type { Page } from '@playwright/test';

export async function captureBoardPosition(page: Page, boardId: string) {
    if (boardId === 'Ops-47-Missions-scrolled') {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    }
}
