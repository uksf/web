import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { allow, pin, startCapture, submit, type Sent } from './feedback-harness';
import { apiUrl, mockApi } from './mock-api';

type Marked = Window & { realError?: typeof console.error; realFetch?: typeof fetch };

const rememberReal = (page: Page) => page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
        const marked = window as Marked;
        marked.realError = console.error;
        marked.realFetch = window.fetch;
    });
});

const patched = (page: Page) => page.evaluate(() => {
    const marked = window as Marked;
    return { error: console.error !== marked.realError, fetch: window.fetch !== marked.realFetch };
});

async function failOnce(page: Page, text: string) {
    await page.evaluate(async message => {
        console.error(message);
        await fetch(`/missing/${message}`, { method: 'POST' });
    }, text);
}

test('an account the API refuses gets no trigger, overlay code or error capture', async ({ page }) => {
    await rememberReal(page);
    const chunks: string[] = [];
    page.on('request', request => { if (/feedback-(capture|errors)\.tsx?$/.test(new URL(request.url()).pathname)) chunks.push(request.url()); });
    await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/feedback-captures/allowed`, () => HttpResponse.json({ allowed: false }))] });
    const answered = page.waitForResponse(`${apiUrl}/feedback-captures/allowed`);
    await page.goto('/home');
    expect(await (await answered).json()).toEqual({ allowed: false });
    await expect(page.getByTestId('shell')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('feedback-trigger')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Feedback' })).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(chunks).toEqual([]);
    expect(await patched(page)).toEqual({ error: false, fetch: false });
});

test('signing out removes the error capture and forgets what it held', async ({ page }) => {
    await rememberReal(page);
    const sent = await allow(page);
    await page.goto('/home');
    await expect.poll(() => patched(page)).toEqual({ error: true, fetch: true });
    await failOnce(page, 'first-account');
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect.poll(() => patched(page)).toEqual({ error: false, fetch: false });
    await page.getByLabel(/Email/).fill('james.hartley@example.com');
    await page.locator('input[type=password]').fill('password-1234');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home/);
    await expect.poll(() => patched(page)).toEqual({ error: true, fetch: true });
    await failOnce(page, 'second-account');
    await startCapture(page);
    await pin(page, 40, 160);
    await submit(page);
    const body = sent[0] as Sent;
    expect(body.consoleErrors).toEqual(['second-account']);
    expect(body.apiErrors.map(error => error.path)).toEqual(['/missing/second-account']);
});

test('losing permission to capture removes the trigger and the error capture', async ({ page }) => {
    await rememberReal(page);
    let allowed = true;
    await allow(page, [], { role: 'member', claims: { impersonator: 'admin-1' }, extra: [http.get(`${apiUrl}/feedback-captures/allowed`, () => HttpResponse.json({ allowed }))] });
    await page.goto('/home');
    await expect.poll(() => patched(page)).toEqual({ error: true, fetch: true });
    allowed = false;
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: /Stop viewing/ }).click();
    await expect(page.getByTestId('feedback-trigger')).toHaveCount(0);
    await expect.poll(() => patched(page)).toEqual({ error: false, fetch: false });
});
