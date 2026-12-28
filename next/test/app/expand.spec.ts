import { expect, test, type Locator, type Page } from '@playwright/test';
import { homeNow } from './home/home-fixtures';
import { mockApi } from './mock-api';
import { sweepHandlers } from './sweep-fixtures';

async function open(page: Page, path: string, width = 1440) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(homeNow);
    await mockApi(page, { role: 'admin', extra: sweepHandlers() });
    await page.goto(path);
}

const clickAndSample = (button: Locator, box: string, again = 0) => button.evaluate((element: HTMLElement, { selector, wait }) => new Promise<number[]>(resolve => {
    const target = element.closest('.lgx') ?? element.closest('.lrow')!.parentElement!.querySelector(selector)!;
    const heights: number[] = [];
    const sample = () => {
        if (target.isConnected) heights.push(target.getBoundingClientRect().height);
        if (performance.now() - start < 700) requestAnimationFrame(sample);
        else resolve(heights);
    };
    let start = performance.now();
    element.click();
    if (!wait) { requestAnimationFrame(sample); return; }
    window.setTimeout(() => { heights.push(target.getBoundingClientRect().height); start = performance.now(); element.click(); requestAnimationFrame(sample); }, wait);
}), { selector: box, wait: again });

const rises = (heights: number[]) => heights.filter((height, index) => index > 0 && height > heights[index - 1]! + 0.5);

test('a closing folder never grows back before it goes', async ({ page }) => {
    await open(page, '/information/docs?folder=f-medical&document=d-sop');
    const folder = page.locator('.info-docs aside.tr .lrow', { hasText: 'Medical' }).first();
    await expect(page.getByText('Medic kit list')).toBeVisible();
    const toggle = folder.locator('button[aria-expanded="true"]').first();
    const heights = await clickAndSample(toggle, '.xp');
    expect(heights.length).toBeGreaterThan(4);
    expect(rises(heights)).toEqual([]);
    await expect(page.getByText('Medic kit list')).toHaveCount(0);
});

test('a log row closed while it opens shrinks from where it was', async ({ page }) => {
    await open(page, '/admin/errors', 900);
    const row = page.locator('.lgx > button').first();
    const heights = await clickAndSample(row, '.xp', 90);
    expect(heights.length).toBeGreaterThan(4);
    expect(rises(heights)).toEqual([]);
});

test('the last row of an open folder keeps its divider when more rows follow', async ({ page }) => {
    await open(page, '/information/docs?folder=f-medical&document=d-sop');
    await expect(page.locator('.info-docs aside.tr .lrow', { hasText: 'Medic kit list' })).toHaveCSS('border-bottom-color', 'rgba(255, 240, 210, 0.06)');
});

test('an open phone log row keeps its date clear of the copy button', async ({ page }) => {
    await open(page, '/admin/errors', 375);
    const row = page.locator('.lgx').first();
    await row.locator('button.qr').click();
    const copy = await row.locator('.lcopy').boundingBox();
    const date = await row.locator('.w > :last-child').boundingBox();
    expect(date!.x + date!.width).toBeLessThanOrEqual(copy!.x);
});

test('the reason field of a request shows keyboard focus', async ({ page }) => {
    await open(page, '/command/requests');
    await page.getByRole('button', { name: 'New request' }).first().click();
    const reason = page.getByRole('textbox', { name: 'Reason' });
    await expect(reason).not.toHaveCSS('box-shadow', 'rgb(254, 196, 0) 0px 0px 0px 1px inset');
    await reason.focus();
    await expect(reason).toHaveCSS('box-shadow', 'rgb(254, 196, 0) 0px 0px 0px 1px inset');
});

test('the inherit checkbox sits inside its permission panel', async ({ page }) => {
    await open(page, '/information/docs?folder=f-medical&document=d-sop');
    await page.locator('.info-docs aside.tr .lrow', { hasText: 'Medical' }).first().hover();
    await page.getByRole('button', { name: 'Create new document in Medical' }).click();
    await page.getByRole('button', { name: 'Viewers' }).click();
    await expect(page.locator('.pp .cbx', { hasText: 'Inherit from parent' })).toHaveCSS('padding-left', '16px');
});
    for (const head of await panel.locator('.ph2[aria-expanded="false"]').all()) await head.click();
    const box = page.locator('.ppx > .cbx').first();
    if (await box.count()) await expect(box).toHaveCSS('padding-left', '16px');
    else throw new Error('no inherit checkbox in the new folder dialog');
});
