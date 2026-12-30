import { expect, test, type Locator } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { adminApi, route } from './admin/admin-mocks';
import { variableItems } from './admin/page-fixtures';
import { apiUrl, mockApi } from './mock-api';
import { now } from './modpack/fixtures';
import { mockModpack } from './modpack/mock-modpack';
import { mockProfile } from './profile/profile-mock';
import { recruiterOptions } from './recruit-units/rec-mock';

function gate() {
    let open = () => undefined as void;
    const held = new Promise<void>(resolve => { open = resolve; });
    return { open: () => open(), held };
}

const refusal = (error: string) => HttpResponse.json({ error, statusCode: 400 }, { status: 400 });

async function expectCentredRing(button: Locator, before: { x: number; y: number; width: number; height: number }) {
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button).toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)');
    const ring = await button.evaluate(node => {
        const { position, width, height, borderTopLeftRadius } = getComputedStyle(node, '::after');
        return { position, width, height, radius: borderTopLeftRadius, before: getComputedStyle(node, '::before').width };
    });
    expect(ring).toMatchObject({ position: 'absolute', width: '14px', height: '14px', radius: '50%' });
    expect(ring.before).not.toBe('12px');
    expect(await button.boundingBox()).toEqual(before);
}

test('a held passkey removal turns its menu icon into the ring', async ({ page }) => {
    const removal = gate();
    await mockProfile(page, { extra: [http.delete(`${apiUrl}/passkeys/:id`, async () => { await removal.held; return refusal('Removal refused'); })] });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/profile');
    const options = page.getByRole('button', { name: 'Bitwarden options' });
    await options.click();
    const before = (await options.boundingBox())!;
    await page.getByRole('menuitem', { name: 'Remove passkey' }).click();
    const confirm = page.getByRole('dialog').getByRole('button', { name: /Remove/ });
    if (await confirm.count()) await confirm.click();
    await expectCentredRing(options, before);
    await expect(page.getByRole('button', { name: 'MacBook Pro options' })).toBeEnabled();
    removal.open();
    await expect(options).toBeEnabled();
});

test('a held message delete turns its bin icon into the ring', async ({ page }) => {
    const removal = gate();
    const { mock } = recruiterOptions();
    await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { ...mock, extra: [http.post(`${apiUrl}/commentthread/tom-sr1/:id`, async () => { await removal.held; return new HttpResponse(null, { status: 200 }); }), ...(mock.extra ?? [])] });
    await page.goto('/recruitment/tom');
    await page.getByRole('tab', { name: /Recruiter chat/ }).click();
    const remove = page.getByTestId('comments').getByRole('button', { name: 'Delete message' });
    await expect(remove).toHaveCount(1);
    const before = (await remove.boundingBox())!;
    await remove.click();
    await expectCentredRing(remove, before);
    removal.open();
});

test('a refused variable delete shows the reason and frees the row', async ({ page }) => {
    const removal = gate();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await adminApi(page, recorder => [
        http.delete(`${apiUrl}/variables/:key`, async () => { await removal.held; return refusal('This variable is in use'); }),
        route(recorder, 'get', '/variables', variableItems)
    ]);
    await page.goto('/admin/variables');
    await page.getByRole('button', { name: 'DISCORD', exact: true }).click();
    const remove = page.getByRole('button', { name: 'Delete DISCORD_FILTER_WEEKLY_EVENTS' });
    await remove.click();
    await page.getByRole('button', { name: 'Delete variable' }).click();
    await expect(remove).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('button[aria-busy="true"]')).toHaveCount(1);
    removal.open();
    await expect(page.getByText('This variable is in use')).toBeVisible();
    await expect(remove).toBeEnabled();
});

test('the phone Workshop menu cannot send a second request for a mod that is busy', async ({ page }) => {
    const update = gate();
    let posts = 0;
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 375, height: 812 });
    await mockModpack(page, 'admin', undefined, [http.post(`${apiUrl}/workshop/:id/update`, async () => { posts += 1; await update.held; return new HttpResponse(null, { status: 200 }); })]);
    await page.goto('/modpack/workshop');
    const row = page.getByTestId('workshop-mod').filter({ hasText: 'EW Drone Jammer' });
    await row.getByRole('button', { name: 'Actions for EW Drone Jammer' }).click();
    await page.getByRole('menuitem', { name: /Update/ }).click();
    await expect(row.locator('button[aria-busy="true"]')).toHaveCount(1);
    await row.getByRole('button', { name: 'Actions for EW Drone Jammer' }).click();
    await expect(page.getByRole('menuitem', { name: /Update/ })).toBeDisabled();
    expect(posts).toBe(1);
    update.open();
    await expect(row.locator('button[aria-busy="true"]')).toHaveCount(0);
});
