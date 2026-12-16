import { expect, test, type Locator } from '@playwright/test';
import { adminApi, route } from './admin-mocks';
import { adminHandlers } from './admin-handlers';
import { resourceEvents, resourceHistory, resourceRuns, resourcesLive } from './resource-fixtures';

const end = async (item: Locator) => {
    const box = await item.boundingBox();
    expect(box, `${await item.textContent()} has no box`).toBeTruthy();
    return box!.x + box!.width;
};

for (const width of [320, 375]) {
    test(`Tools actions stay inside a ${width}px phone`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await adminApi(page, recorder => adminHandlers(recorder));
        await page.goto('/admin/tools');
        const run = page.getByRole('button', { name: 'Run Update Discord Users' });
        await expect(run).toBeVisible();
        expect(await end(run), `Run ends past ${width}`).toBeLessThanOrEqual(width);
    });

    test(`Backup remove actions stay inside a ${width}px phone`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await adminApi(page, recorder => adminHandlers(recorder));
        await page.goto('/admin/backups');
        const remove = page.getByRole('button', { name: 'Remove logs\\' });
        await expect(remove).toBeVisible();
        expect(await end(remove), `Remove logs ends past ${width}`).toBeLessThanOrEqual(width);
    });

    test(`Server comparison stays inside a ${width}px phone`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await adminApi(page, recorder => adminHandlers(recorder));
        await page.goto('/admin/servers');
        const build = page.getByText('25628655', { exact: true });
        await expect(build).toBeVisible();
        expect(await end(build), `Latest build ends past ${width}`).toBeLessThanOrEqual(width);
    });

    test(`Resource range chips can be scrolled into a ${width}px phone`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await adminApi(page, recorder => [
            route(recorder, 'get', '/resources/live', resourcesLive),
            route(recorder, 'get', '/resources/runs', resourceRuns),
            route(recorder, 'get', '/resources/history', resourceHistory),
            route(recorder, 'get', '/resources/events', resourceEvents)
        ]);
        await page.goto('/admin/resources');
        const chip = page.getByRole('button', { name: 'Last 1 d' });
        await page.locator('.prb').evaluate(el => { el.scrollLeft = el.scrollWidth; });
        const box = await chip.boundingBox();
        expect(box, 'Last 1 d has no box').toBeTruthy();
        expect(box!.x + box!.width, `Last 1 d ends at ${box!.x + box!.width}`).toBeLessThanOrEqual(width);
        await chip.click();
        await expect(chip).toHaveAttribute('aria-pressed', 'true');
    });
}
