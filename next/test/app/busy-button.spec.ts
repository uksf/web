import { expect, test, type Locator, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { fakeWebAuthn } from './fake-webauthn';
import { apiUrl, mockApi } from './mock-api';
import { opsData, opsHandlers } from './ops-missions/handlers';

const box = async (button: Locator) => (await button.boundingBox())!;

const ring = (button: Locator) => button.evaluate(node => {
    const icon = node.querySelector('.mi');
    const style = icon ? getComputedStyle(icon, '::after') : getComputedStyle(node, '::before');
    return { width: style.width, radius: style.borderTopLeftRadius, motion: style.animationName.split(',')[0], opacity: getComputedStyle(node).opacity };
});

async function heldLogin(page: Page) {
    let release = () => undefined as void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const refused = async () => { await held; return HttpResponse.json({ error: 'Incorrect password', statusCode: 400 }, { status: 400 }); };
    await fakeWebAuthn(page, { conditional: false, createCapability: false });
    await mockApi(page, { role: 'guest', extra: [http.post(`${apiUrl}/auth/login`, refused), http.post(`${apiUrl}/auth/passkey/options`, refused)] });
    await page.goto('/login');
    await page.locator('#email').fill('a@example.com');
    await page.locator('#password').fill('secret');
    return { release: () => release(), signIn: page.getByRole('button', { name: 'Sign in', exact: true }), passkey: page.getByRole('button', { name: /Sign in with a passkey/ }) };
}

test.describe('with motion', () => {
    test.use({ contextOptions: { reducedMotion: 'no-preference' } });

    test('the pressed button shows a turning ring, keeps its size, and clears when the request ends', async ({ page }) => {
        const { release, signIn, passkey } = await heldLogin(page);
        const before = await box(signIn);
        await signIn.click();
        await expect(signIn).toHaveAttribute('aria-busy', 'true');
        await expect(signIn).toBeDisabled();
        await expect.poll(() => ring(signIn)).toEqual({ width: '12px', radius: '50%', motion: 'busy-spin', opacity: '1' });
        expect(await box(signIn)).toEqual(before);
        await expect(passkey).toBeDisabled();
        await expect(passkey).not.toHaveAttribute('aria-busy');
        release();
        await expect(signIn).toBeEnabled();
        await expect(signIn).not.toHaveAttribute('aria-busy');
    });

    test('a button with an icon turns the icon into the ring', async ({ page }) => {
        const { release, signIn, passkey } = await heldLogin(page);
        const before = await box(passkey);
        await passkey.click();
        await expect(passkey).toHaveAttribute('aria-busy', 'true');
        await expect.poll(() => ring(passkey)).toEqual({ width: '14px', radius: '50%', motion: 'busy-spin', opacity: '1' });
        expect(await box(passkey)).toEqual(before);
        await expect(signIn).not.toHaveAttribute('aria-busy');
        release();
        await expect(passkey).toBeEnabled();
    });
});

test('pressing Enter in the form spins the Sign in button', async ({ page }) => {
    const { release, signIn, passkey } = await heldLogin(page);
    await page.locator('#password').press('Enter');
    await expect(signIn).toHaveAttribute('aria-busy', 'true');
    await expect(passkey).not.toHaveAttribute('aria-busy');
    release();
    await expect(signIn).toBeEnabled();
});

test('the ring stays still when the visitor asks for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { release, signIn } = await heldLogin(page);
    await signIn.click();
    await expect(signIn).toHaveAttribute('aria-busy', 'true');
    await expect.poll(() => ring(signIn)).toEqual({ width: '12px', radius: '50%', motion: 'none', opacity: '1' });
    release();
    await expect(signIn).toBeEnabled();
});

test('a held campaign delete swaps the bin icon for the ring inside the button', async ({ page }) => {
    let release = () => undefined as void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await mockApi(page, { role: 'admin', extra: [
        http.delete(`${apiUrl}/campaigns/c-kestrel`, async () => { await held; return HttpResponse.json({ error: 'Delete refused', statusCode: 400 }, { status: 400 }); }),
        ...opsHandlers(opsData())
    ] });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    await page.getByRole('button', { name: 'Delete campaign' }).click();
    const remove = page.getByRole('dialog').getByRole('button', { name: 'Delete campaign' });
    const before = await box(remove);
    await remove.click();
    await expect(remove).toHaveAttribute('aria-busy', 'true');
    const icon = remove.locator('.mi');
    await expect(icon).toHaveCSS('position', 'relative');
    await expect(icon).toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)');
    expect((await ring(remove)).width).toBe('14px');
    expect(await box(remove)).toEqual(before);
    release();
    await expect(page.getByText('Delete refused')).toBeVisible();
    await expect(remove).toHaveCount(0);
});
