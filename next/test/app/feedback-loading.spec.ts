import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { members, ranks, roles, trainings, units } from './cmd-requests/fixtures';
import { openRequests } from './cmd-requests/handlers';
import { apiUrl } from './mock-api';

test('request fields keep their shape while their choices load', async ({ page }) => {
    await page.setViewportSize({ width: 1470, height: 802 });
    let release = () => undefined as void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const slow = (path: string, body: object[]) => http.get(`${apiUrl}${path}`, async () => { await held; return HttpResponse.json(body); });
    await openRequests(page, {}, { extra: [slow('/accounts/members', members), slow('/ranks', ranks), slow('/roles', roles), slow('/trainings', trainings), slow('/units', units)] });
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    await expect(dialog.getByRole('tab')).toHaveCount(8);
    const loadingNote = dialog.getByRole('status').filter({ hasText: /^Loading/ });
    const measure = async (state: 'loading' | 'loaded') => {
        const shapes: string[][] = [];
        for (const tab of await dialog.getByRole('tab').all()) {
            await tab.click();
            await expect(tab).toHaveAttribute('aria-selected', 'true');
            if (state === 'loading') await expect(loadingNote.first()).toBeAttached();
            else await expect(loadingNote).toHaveCount(0);
            shapes.push(await dialog.locator('label, input, textarea, .skl').evaluateAll(fields => fields.map(field => { const box = field.getBoundingClientRect(); return `${field.tagName} ${box.x},${box.y} ${box.width}x${box.height}`; })));
        }
        return shapes;
    };
    const loading = await measure('loading');
    expect(loading.every(fields => fields.length > 0)).toBe(true);
    release();
    expect(await measure('loaded')).toEqual(loading);
});
