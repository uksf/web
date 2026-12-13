import type { Page } from '@playwright/test';

export const picks = {
    '8B': async (page: Page) => page.locator('.btn, .qb.sm').evaluateAll(nodes => {
        let count = 0;
        for (const node of nodes) if (getComputedStyle(node).height === '32px') {
            (node as HTMLElement).style.setProperty('height', '36px', 'important');
            count++;
        }
        return count;
    }),
};

export type PickId = keyof typeof picks;

export async function applyPicks(page: Page, ids: PickId[]) {
    const counts: Record<string, number> = {};
    for (const id of ids) {
        if (!Object.hasOwn(picks, id)) throw new Error(`Unknown pick: ${id}`);
        counts[id] = await picks[id](page);
    }
    return counts;
}
