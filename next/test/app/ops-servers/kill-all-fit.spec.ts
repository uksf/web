import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { fixedNow } from './servers-fixtures';
import { openServers } from './setup';

const targets = Array.from({ length: 30 }, (_, index) => ({ processId: 5000 + index, startedAt: fixedNow.toISOString(), bootId: 'boot-a', startTicks: 9000 + index }));

for (const [width, height] of [[1366, 600], [375, 560]]) {
    test(`the kill-all confirmation keeps its actions on screen at ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const { calls } = await openServers(page, 'admin', { extra: [http.get(`${apiUrl}/gameservers/killall`, () => HttpResponse.json(targets))] });
        await page.getByRole('button', { name: /Kill \d+ Arma/ }).click();
        const dialog = page.getByRole('alertdialog');
        await expect(dialog).toContainText('Process 5029');
        const confirm = dialog.getByRole('button', { name: 'Kill 30 instances' });
        const reachable = await confirm.evaluate(button => {
            const box = button.getBoundingClientRect();
            const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            return { inView: box.top >= 0 && box.bottom <= window.innerHeight && box.left >= 0 && box.right <= window.innerWidth, hit: !!hit && button.contains(hit) };
        });
        expect(reachable).toEqual({ inView: true, hit: true });
        const cancel = await dialog.getByRole('button', { name: 'Cancel' }).evaluate(button => { const box = button.getBoundingClientRect(); return box.top >= 0 && box.bottom <= window.innerHeight; });
        expect(cancel).toBe(true);
        await confirm.click();
        await expect.poll(() => calls.filter(call => call.path.includes('killall')).length).toBe(1);
    });
}
