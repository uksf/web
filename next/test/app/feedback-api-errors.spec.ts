import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { allow, pin, recording, startCapture, submit, type Sent } from './feedback-harness';
import { apiUrl } from './mock-api';
import { serversHandlers } from './ops-servers/servers-fixtures';

const refused = () => HttpResponse.json({ error: 'refused', statusCode: 500 }, { status: 500 });

async function capturedErrors(page: Page, sent: unknown[]) {
    await startCapture(page);
    await pin(page, 40, 160);
    await submit(page);
    return (sent.at(-1) as Sent).apiErrors;
}

test('a failed page query is recorded', async ({ page }) => {
    const sent = await allow(page, [], { role: 'admin', extra: [http.get(`${apiUrl}/variables`, refused)] });
    await page.goto('/home');
    await recording(page);
    await page.getByTestId('side-nav').getByRole('link', { name: 'Admin' }).click();
    await page.getByRole('link', { name: 'Variables' }).click();
    await expect(page.getByText('The variables did not load')).toBeVisible();
    expect(await capturedErrors(page, sent)).toContainEqual({ method: 'GET', path: '/variables', status: 500, at: expect.stringMatching(/^2026-12-07T/) });
});

test('a failed mutation is recorded', async ({ page }) => {
    const sent = await allow(page, [], { role: 'admin', extra: [http.get(`${apiUrl}/variables`, () => HttpResponse.json([{ key: 'BUILD_A', item: 'one' }])), http.patch(`${apiUrl}/variables`, refused)] });
    await page.goto('/admin/variables');
    await recording(page);
    await page.getByRole('button', { name: 'Edit BUILD_A' }).click();
    await page.getByRole('textbox', { name: 'Value of BUILD_A' }).fill('two');
    const answered = page.waitForResponse(response => response.request().method() === 'PATCH');
    await page.getByRole('button', { name: 'Save' }).click();
    await answered;
    expect(await capturedErrors(page, sent)).toContainEqual(expect.objectContaining({ method: 'PATCH', path: '/variables', status: 500 }));
});

test('a failed file download is recorded', async ({ page }) => {
    const sent = await allow(page, [], { role: 'admin', extra: [http.get(`${apiUrl}/gameservers/:id/log/download`, refused), ...serversHandlers({}, [])] });
    await page.goto('/operations/servers?log=server-main');
    await recording(page);
    await page.getByRole('button', { name: 'Download the log' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    expect(await capturedErrors(page, sent)).toContainEqual(expect.objectContaining({ method: 'GET', path: '/gameservers/server-main/log/download', status: 500 }));
});

test('a request that never reaches the API is recorded with status 0', async ({ page }) => {
    const sent = await allow(page, [], { role: 'admin', extra: [http.get(`${apiUrl}/variables`, () => HttpResponse.json([{ key: 'BUILD_A', item: 'one' }]))] });
    await page.route(`${apiUrl}/variables/BUILD_A`, route => route.request().method() === 'DELETE' ? route.abort() : route.fallback());
    await page.goto('/admin/variables');
    await recording(page);
    await page.getByRole('button', { name: 'Delete BUILD_A' }).click();
    const failed = page.waitForEvent('requestfailed');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await failed;
    expect(await capturedErrors(page, sent)).toContainEqual(expect.objectContaining({ method: 'DELETE', path: '/variables/BUILD_A', status: 0 }));
});

test('failures of the feedback requests themselves are left out', async ({ page }) => {
    const sent = await allow(page, [{ status: 500, body: { error: 'refused', statusCode: 500 } }, { status: 200, body: { id: 'cap-1' } }]);
    await page.goto('/home');
    await recording(page);
    await startCapture(page);
    await pin(page, 40, 160);
    await page.getByRole('button', { name: 'Submit feedback' }).click();
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('status')).toHaveText('Queued for review');
    expect((sent[1] as Sent).apiErrors.filter(error => error.path.startsWith('/feedback-captures'))).toEqual([]);
});

test('an observer that throws does not replace the request error or skip the sign-out', async ({ page }) => {
    await page.goto('/settings.json');
    const seen = await page.evaluate(async path => {
        const { ApiClient } = await import(path);
        let signOuts = 0;
        const outcome: unknown[] = [];
        for (const fetcher of [async () => new Response('{"error":"expired","statusCode":401}', { status: 401 }), async () => { throw new TypeError('offline'); }]) {
            const api = new ApiClient('http://x.test', () => 'token', fetcher, () => { signOuts += 1; });
            api.observer = () => { throw new Error('observer broke'); };
            outcome.push(await api.request('GET', '/x').catch((error: { error: string; statusCode: number }) => ({ error: error.error, statusCode: error.statusCode })));
        }
        return { outcome, signOuts };
    }, '/src/core/api.ts');
    expect(seen).toEqual({ outcome: [{ error: 'expired', statusCode: 401 }, { error: 'Network error - unable to reach the server', statusCode: 0 }], signOuts: 1 });
});

test('the client reports to nobody until an observer is set and after it is removed', async ({ page }) => {
    await page.goto('/settings.json');
    const seen = await page.evaluate(async ([apiPath, errorsPath]) => {
        const { ApiClient } = await import(apiPath);
        const { installFeedbackErrors, readFeedbackErrors } = await import(errorsPath);
        const api = new ApiClient('http://x.test', () => null, () => Promise.resolve(new Response('', { status: 503 })));
        const fetchBefore = window.fetch;
        const fail = (path: string) => api.request('GET', path).catch(() => undefined);
        const paths = () => readFeedbackErrors().apiErrors.map((error: { path: string }) => error.path);
        await fail('/before');
        const observers = [api.observer];
        const uninstall = installFeedbackErrors(api);
        const samePageFetch = window.fetch === fetchBefore;
        await fail('/during?check=someone');
        await fail('/auth/passwordReset/zq-one-time');
        await fail('/feedback-captures/allowed');
        const during = paths();
        uninstall();
        await fail('/after');
        observers.push(api.observer);
        return { observers, during, after: paths(), samePageFetch };
    }, ['/src/core/api.ts', '/src/app/shell/feedback-errors.ts']);
    expect(seen).toEqual({ observers: [null, null], during: ['/during', '/auth/passwordReset/[redacted]'], after: [], samePageFetch: true });
});

test('a path the recorder cannot read leaves the API error and the 401 sign-out as they are', async ({ page }) => {
    await page.goto('/settings.json');
    const seen = await page.evaluate(async ([apiPath, errorsPath]) => {
        const { ApiClient } = await import(apiPath);
        const { installFeedbackErrors, readFeedbackErrors } = await import(errorsPath);
        const refusal = { error: 'The session has ended', statusCode: 401, detailCode: 7, validation: { reports: [] } };
        let signedOut = 0;
        const api = new ApiClient('http://x.test', () => 'token', () => Promise.resolve(new Response(JSON.stringify(refusal), { status: 401 })), () => { signedOut += 1; });
        const uninstall = installFeedbackErrors(api);
        const refused = await api.request('GET', '//[').catch((error: unknown) => error instanceof Error ? String(error) : error);
        const recorded = readFeedbackErrors().apiErrors.map(({ method, path, status }: { method: string; path: string; status: number }) => ({ method, path, status }));
        uninstall();
        return { refused, signedOut, recorded };
    }, ['/src/core/api.ts', '/src/app/shell/feedback-errors.ts']);
    expect(seen).toEqual({
        refused: { error: 'The session has ended', statusCode: 401, detailCode: 7, validation: { reports: [] } },
        signedOut: 1,
        recorded: [{ method: 'GET', path: '[unreadable path]', status: 401 }]
    });
});

for (const [name, from, to] of [['phone to desktop', 390, 1440], ['desktop to phone', 1440, 390]] as const) {
    test(`a failed call is still recorded after a resize from ${name}`, async ({ page }) => {
        await page.setViewportSize({ width: from, height: 900 });
        let failing = true;
        const sent = await allow(page, [], { role: 'admin', extra: [http.get(`${apiUrl}/variables`, () => failing ? refused() : HttpResponse.json([]))] });
        await page.goto('/home');
        await recording(page);
        await page.evaluate(() => {
            window.history.pushState({}, '', '/admin/variables');
            window.dispatchEvent(new PopStateEvent('popstate'));
        });
        await expect(page.getByText('The variables did not load')).toBeVisible();
        failing = false;
        await page.setViewportSize({ width: to, height: 900 });
        await expect(page.getByTestId(to === 390 ? 'tab-bar' : 'side-nav')).toBeVisible();
        expect(await capturedErrors(page, sent)).toContainEqual(expect.objectContaining({ method: 'GET', path: '/variables', status: 500 }));
    });
}
