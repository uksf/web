import { expect, test, type Locator, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { fixedNow, offlineServers } from './servers-fixtures';
import { openServers } from './setup';

const unavailable = { error: 'Servers are unavailable', statusCode: 503 };

function gateFor(target: string, pending: boolean) {
    let hits = 0;
    let others = 0;
    let releaseHeld = () => {};
    let releaseNext = () => {};
    const held = new Promise<void>(resolve => { releaseHeld = resolve; });
    const next = new Promise<void>(resolve => { releaseNext = resolve; });
    const handler = http.get(`${apiUrl}/gameservers/available`, async ({ request }) => {
        const name = new URL(request.url).searchParams.get('name');
        if (name !== target) {
            others += 1;
            return HttpResponse.json(false);
        }
        hits += 1;
        if (pending) {
            if (hits === 1) {
                await held;
                return HttpResponse.json(unavailable, { status: 503 });
            }
            await next;
            return HttpResponse.json(false);
        }
        if (hits === 1) return HttpResponse.json(unavailable, { status: 503 });
        if (hits === 2) return HttpResponse.json(false);
        await held;
        return HttpResponse.json(false);
    });
    return { handler, hits: () => hits, others: () => others, releaseHeld, releaseNext };
}

const field = (form: Locator, label: string) => form.getByLabel(label, { exact: true }).locator('..');

async function editor(page: Page, handler: ReturnType<typeof gateFor>['handler']) {
    await openServers(page, 'admin', { servers: offlineServers(), extra: [handler] }, '/operations/servers?server=server-quaternary&edit=1');
    const form = page.getByRole('form', { name: 'Edit Quaternary' });
    await expect(form.getByLabel('Server password', { exact: true })).toHaveValue('stored-pass');
    return form;
}

async function recoveredRoundTrip(page: Page, label: string, value: string, other: string) {
    const gate = gateFor(value, false);
    const form = await editor(page, gate.handler);
    const input = form.getByLabel(label, { exact: true });
    const save = form.getByRole('button', { name: 'Save' });
    await input.fill(value);
    await expect(field(form, label)).toContainText('Servers are unavailable');
    expect(gate.hits(), `${label} ${value} did not fail its first check`).toBe(1);
    await input.fill(other);
    await input.fill(value);
    await expect.poll(() => gate.hits(), { message: `${label} ${value} did not recheck after the failed round trip` }).toBe(2);
    await expect(field(form, label)).not.toContainText('Servers are unavailable');
    await expect(save).toBeEnabled();
    await page.clock.pauseAt(fixedNow);
    const skipped = gate.others();
    await input.fill(other);
    await input.fill(value);
    await expect(save).toBeDisabled();
    expect(gate.hits(), `${label} ${value} reused the recovered result before the next check`).toBe(2);
    expect(gate.others(), `${label} ${other} was checked before its debounce settled`).toBe(skipped);
    await page.clock.runFor(500);
    await expect.poll(() => gate.hits(), { message: `${label} ${value} did not start a new check after the debounce` }).toBe(3);
    await expect(save).toBeDisabled();
    await expect(field(form, label)).not.toContainText('Servers are unavailable');
    gate.releaseHeld();
    await expect(field(form, label)).not.toContainText('Servers are unavailable');
    await expect(save).toBeEnabled();
}

function oldAttempt(page: Page, target: string) {
    return new Promise<string>(resolve => {
        const matches = (url: string) => {
            const parsed = new URL(url);
            return parsed.pathname.endsWith('/gameservers/available') && parsed.searchParams.get('name') === target;
        };
        const finish = (signal: string) => {
            page.off('response', onResponse);
            page.off('requestfailed', onFailed);
            resolve(signal);
        };
        const onResponse = (response: { url: () => string; status: () => number }) => {
            if (matches(response.url()) && response.status() === 503) finish('response');
        };
        const onFailed = (request: { url: () => string; failure: () => { errorText: string } | null }) => {
            if (matches(request.url())) finish(`cancelled:${request.failure()?.errorText ?? 'unknown'}`);
        };
        page.on('response', onResponse);
        page.on('requestfailed', onFailed);
    });
}

async function pendingRoundTrip(page: Page, label: string, value: string, other: string) {
    const gate = gateFor(value, true);
    const form = await editor(page, gate.handler);
    const input = form.getByLabel(label, { exact: true });
    const save = form.getByRole('button', { name: 'Save' });
    await input.fill(value);
    await expect.poll(() => gate.hits(), { message: `${label} ${value} did not start its first check` }).toBe(1);
    await page.clock.pauseAt(fixedNow);
    const settled = oldAttempt(page, value);
    await input.fill(other);
    await input.fill(value);
    await expect(save).toBeDisabled();
    expect(gate.hits(), `${label} ${value} started another check before the debounce`).toBe(1);
    await page.clock.runFor(500);
    await expect.poll(() => gate.hits(), { message: `${label} ${value} joined the pending check instead of starting another` }).toBe(2);
    const signal = await Promise.race([
        settled,
        new Promise<string>(resolve => setTimeout(() => resolve('still-held'), 200))
    ]);
    if (signal === 'still-held') {
        gate.releaseHeld();
        const delivered = await settled;
        expect(delivered, `${label} ${value} old 503 was not processed before the assertion`).toBe('response');
        await page.evaluate(() => new Promise<void>(resolve => queueMicrotask(() => queueMicrotask(resolve))));
    }
    await expect(field(form, label)).not.toContainText('Servers are unavailable');
    await expect(save).toBeDisabled();
    expect(gate.hits(), `${label} ${value} let the late 503 stand in for the new check`).toBe(2);
    gate.releaseNext();
    await expect(field(form, label)).not.toContainText('Servers are unavailable');
    await expect(save).toBeEnabled();
}

test('a recovered name stays blocked until the next Outpost check succeeds', async ({ page }) => {
    await recoveredRoundTrip(page, 'Name', 'Outpost', 'Relay');
});

test('a recovered API port stays blocked until the next 7100 check succeeds', async ({ page }) => {
    await recoveredRoundTrip(page, 'API port', '7100', '7200');
});

test('a late 503 for a pending name check does not replace the Outpost check', async ({ page }) => {
    await pendingRoundTrip(page, 'Name', 'Outpost', 'Relay');
});

test('a late 503 for a pending API port check does not replace the 7100 check', async ({ page }) => {
    await pendingRoundTrip(page, 'API port', '7100', '7200');
});
