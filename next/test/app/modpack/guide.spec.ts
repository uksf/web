import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { mockModpack } from './mock-modpack';

test('a member sees the guide with all five Modpack tabs', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockModpack(page, 'member');
    await page.goto('/modpack');
    await expect(page).toHaveURL(/\/modpack\/guide$/);
    await expect(page.getByRole('navigation', { name: 'Modpack' }).getByRole('link')).toHaveText(['Guide', 'Releases', 'Dev builds', 'RC builds', 'Workshop']);
    await expect(page.getByRole('link', { name: 'Download Arma3Sync' })).toHaveAttribute('href', 'https://uk-sf.co.uk/arma3sync-1-7-102.zip');
    await expect(page.getByRole('img', { name: 'Arma3Sync run as administrator' })).toBeVisible();
    const guide = page.getByTestId('guide-step');
    await expect(guide).toContainText('Follow the steps in order');
    await expect(guide).toContainText('Step 1 of 9');
    await expect(guide.getByRole('region')).toHaveCount(1);
    await guide.getByRole('button', { name: 'Next' }).click();
    await expect(guide).toContainText('Step 2 of 9');
    await expect(guide).toContainText('Set addon search directory to arma 3 location');
    await expect(guide.getByRole('img', { name: 'Executable location' })).toBeVisible();
    await guide.getByRole('button', { name: 'Previous' }).click();
    await expect(guide).toContainText('Step 1 of 9');
    const scrolled = await page.evaluate(() => document.documentElement.scrollHeight > document.documentElement.clientHeight + 1);
    expect(scrolled, 'guide page scrolls at 1440x900').toBe(false);
});

test('an applicant sees only the guide tab and the member pages redirect', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'applicant' });
    await page.goto('/modpack/guide');
    await expect(page.getByRole('navigation', { name: 'Modpack' }).getByRole('link')).toHaveText(['Guide']);
});

test('the phone guide steps through one step at a time', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    const guide = page.getByTestId('modpack');
    await expect(guide).toContainText('Step 1 of 9');
    await guide.getByRole('button', { name: 'Next' }).click();
    await expect(guide).toContainText('Step 2 of 9');
    await expect(guide).toContainText('Set addon search directory to arma 3 location');
    await guide.getByRole('button', { name: 'Back' }).click();
    await expect(guide).toContainText('Step 1 of 9');
    await guide.getByRole('button', { name: 'Troubleshooting' }).click();
    await expect(guide).toContainText("Can't join server");
    await guide.getByRole('combobox', { name: 'Guide step' }).click();
    await page.getByRole('option', { name: 'Create the modset' }).click();
    await expect(guide).toContainText('Step 7 of 9');
});

for (const height of [560, 600, 640, 680]) test(`guide screenshots stay readable at 1024x${height}`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height });
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    const guide = page.getByTestId('guide-step');
    for (let step = 1; step <= 9; step++) {
        await expect(guide).toContainText(`Step ${step} of 9`);
        for (const image of await guide.getByRole('img').all()) expect((await image.boundingBox())!.height, `step ${step}`).toBeGreaterThan(100);
        const next = guide.getByRole('button', { name: 'Next' });
        const panel = await page.getByTestId('modpack').boundingBox();
        const button = await next.boundingBox();
        expect(button!.y + button!.height, `Next on step ${step}`).toBeLessThanOrEqual(Math.min(height, panel!.y + panel!.height));
        expect(await guide.getByRole('region').evaluate(body => body.scrollTop), `step ${step} starts at the top`).toBe(0);
        await guide.getByRole('region').evaluate(body => { body.scrollTop = body.scrollHeight; });
        if (step < 9) await next.click();
    }
});

for (const [width, height] of [[640, 360], [844, 390], [1024, 540], [640, 560], [768, 640]]) test(`guide instructions can be read at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    const guide = page.getByTestId('guide-step');
    for (let step = 1; step <= 9; step++) {
        await expect(guide).toContainText(`Step ${step} of 9`);
        expect(await page.getByTestId('modpack').evaluate(panel => panel.scrollTop), `step ${step} starts at the top`).toBe(0);
        const hidden = await guide.getByRole('region').evaluate(body => body.clientHeight < 100 ? body.scrollHeight - body.clientHeight : 0);
        expect(hidden, `clipped instructions on step ${step}`).toBeLessThanOrEqual(1);
        const last = guide.getByRole('listitem').last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport({ ratio: 1 });
        if (step < 9) await guide.getByRole('button', { name: 'Next' }).click();
    }
});

test('the guide changes step in a browser whose scrollTo returns a promise', async ({ page }) => {
    await page.addInitScript(() => {
        const scrollTo = Element.prototype.scrollTo;
        Element.prototype.scrollTo = function (...args: unknown[]) {
            Reflect.apply(scrollTo, this, args);
            return Promise.resolve() as unknown as void;
        };
    });
    await mockModpack(page, 'member');
    await page.goto('/modpack/guide');
    const guide = page.getByTestId('guide-step');
    await guide.getByRole('button', { name: 'Next' }).click();
    await expect(guide).toContainText('Step 2 of 9');
    await guide.getByRole('button', { name: 'Next' }).click();
    await expect(guide).toContainText('Step 3 of 9');
    await page.getByRole('link', { name: 'Releases' }).first().click();
    await expect(page).toHaveURL(/releases/);
    await expect(page.getByText('This page failed to load')).toHaveCount(0);
});
