import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { allow, pin, startCapture, submit, type Sent } from './feedback-harness';
import { apiUrl, mockApi } from './mock-api';

type Marked = Window & { realError?: typeof console.error };

const rememberReal = (page: Page) => page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
        (window as Marked).realError = console.error;
    });
});

const recording = (page: Page) => page.evaluate(() => console.error !== (window as Marked).realError);

const heldPaths = (page: Page) => page.evaluate(async path => {
    const { readFeedbackErrors } = await import(path);
    return readFeedbackErrors().apiErrors.map((error: { path: string }) => error.path) as string[];
}, '/src/app/shell/feedback-errors.ts');

const logError = (page: Page, text: string) => page.evaluate(message => console.error(message), text);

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
    expect(await recording(page)).toBe(false);
});

test('signing out removes the error capture and forgets what it held', async ({ page }) => {
    await rememberReal(page);
    const refuse = () => HttpResponse.json({ error: 'refused', statusCode: 500 }, { status: 500 });
    const sent = await allow(page, [], { role: 'member', extra: [http.post(`${apiUrl}/notifications/clear`, refuse), http.get(`${apiUrl}/version`, refuse)] });
    await page.goto('/home');
    await expect.poll(() => recording(page)).toBe(true);
    await logError(page, 'first-account');
    await page.getByRole('button', { name: /^Notifications/ }).click();
    await page.getByText('Clear all').click();
    await expect.poll(() => heldPaths(page)).toContain('/notifications/clear');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect.poll(() => recording(page)).toBe(false);
    await page.getByLabel(/Email/).fill('james.hartley@example.com');
    await page.locator('input[type=password]').fill('password-1234');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home/);
    await expect.poll(() => recording(page)).toBe(true);
    await logError(page, 'second-account');
    await startCapture(page);
    await pin(page, 40, 160);
    await submit(page);
    const body = sent[0] as Sent;
    expect(body.consoleErrors).toHaveLength(1);
    const paths = body.apiErrors.map(error => error.path);
    expect(paths).toContain('/version');
    expect(paths).not.toContain('/notifications/clear');
});

test('losing permission to capture removes the trigger and the error capture', async ({ page }) => {
    await rememberReal(page);
    let allowed = true;
    await allow(page, [], { role: 'member', claims: { impersonator: 'admin-1' }, extra: [http.get(`${apiUrl}/feedback-captures/allowed`, () => HttpResponse.json({ allowed }))] });
    await page.goto('/home');
    await expect.poll(() => recording(page)).toBe(true);
    allowed = false;
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: /Stop viewing/ }).click();
    await expect(page.getByTestId('feedback-trigger')).toHaveCount(0);
    await expect.poll(() => recording(page)).toBe(false);
});

for (const [name, failure] of [
    ['an API error', () => HttpResponse.json({ error: 'refused', statusCode: 500 }, { status: 500 })],
    ['a network error', () => HttpResponse.error()]
] as const) {
    test(`a permission check that fails with ${name} keeps the trigger and the held errors`, async ({ page }) => {
        await rememberReal(page);
        let failing = false;
        let checks = 0;
        const answer = () => { checks++; return failing ? failure() : HttpResponse.json({ allowed: true }); };
        const refuse = () => HttpResponse.json({ error: 'refused', statusCode: 500 }, { status: 500 });
        await allow(page, [], { role: 'member', claims: { impersonator: 'admin-1' }, extra: [http.get(`${apiUrl}/feedback-captures/allowed`, answer), http.post(`${apiUrl}/notifications/clear`, refuse)] });
        await page.goto('/home');
        await expect.poll(() => recording(page)).toBe(true);
        await page.getByRole('button', { name: /^Notifications/ }).click();
        await page.getByText('Clear all').click();
        await expect.poll(() => heldPaths(page)).toContain('/notifications/clear');
        await page.keyboard.press('Escape');
        failing = true;
        const before = checks;
        await page.getByRole('button', { name: 'Profile menu' }).click();
        await page.getByRole('menuitem', { name: /Stop viewing/ }).click();
        await expect.poll(() => checks).toBeGreaterThan(before);
        await page.waitForLoadState('networkidle');
        await expect(page.getByTestId('feedback-trigger')).toBeVisible();
        expect(await recording(page)).toBe(true);
        expect(await heldPaths(page)).toContain('/notifications/clear');
    });
}

test('routes keep only navigation parameters, and token paths are hidden everywhere', async ({ page }) => {
    await page.goto('/settings.json');
    const seen = await page.evaluate(async path => {
        const { safeRoute, redact } = await import(path);
        const token = 'aB3_-'.repeat(8);
        return {
            routes: [
                '/admin/audit?filter=someone&page=2&size=50', '/admin/audit?page=someone@example.com&log=65f1a2b3c4d5e6f7a8b9c0d1', '/docs?query=x&unknown=y',
                '/steamconnection/challenge/abc', '/steamconnection/success/abc', '/steamconnection/success/application/abc', '/passwordReset/abc',
                `/modpack/${token}/log`, '/units/65f1a2b3c4d5e6f7a8b9c0d1'
            ].map(safeRoute),
            texts: [`GET https://x.test/a/${token}: failed`, 'open /steamconnection/challenge/abc now', 'at /admin/audit?filter=someone&page=2', 'Bearer abc', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig'].map(redact)
        };
    }, '/src/app/shell/feedback-redact.ts');
    expect(seen).toEqual({
        routes: [
            '/admin/audit?page=2&size=50', '/admin/audit?log=65f1a2b3c4d5e6f7a8b9c0d1', '/docs',
            '/steamconnection/challenge/[redacted]', '/steamconnection/success/[redacted]', '/steamconnection/success/application/[redacted]', '/passwordReset/[redacted]',
            '/modpack/[redacted]/log', '/units/65f1a2b3c4d5e6f7a8b9c0d1'
        ],
        texts: ['GET https://x.test/a/[redacted]: failed', 'open /steamconnection/challenge/[redacted] now', 'at /admin/audit?filter=[redacted]&page=[redacted]', 'Bearer [redacted]', '[redacted]']
    });
});
