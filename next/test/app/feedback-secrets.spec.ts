import { writeFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { allow, pin, recording, startCapture, submit, type Sent } from './feedback-harness';
import { paged } from './admin/log-fixtures';
import { apiUrl } from './mock-api';
import { offlineServers, serversHandlers } from './ops-servers/servers-fixtures';
import { http, HttpResponse, type RequestHandler } from 'msw';

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 1400 };
const secrets = ['zq-iiii', 'zq-WWWWWWWWWWWWWWWW-long'];
const timestamp = '2026-12-07T10:00:00Z';

type Place = {
    name: string;
    path: string;
    size?: typeof desktop;
    handlers: (secret: () => string) => RequestHandler[];
    show?: (page: Page, secret: string) => Promise<void>;
    target: (page: Page) => Locator;
};

const variables = (secret: () => string) => [http.get(`${apiUrl}/variables`, () => HttpResponse.json([{ key: 'BUILD_TOKEN', item: secret() }, { key: 'BUILD_LIMIT', item: 4 }]))];
const servers = (secret: () => string) => [http.get(`${apiUrl}/gameservers`, () => HttpResponse.json({ servers: offlineServers().map(server => ({ ...server, password: secret(), adminPassword: secret() })), instanceCount: 0, missions: [] })), ...serversHandlers({ servers: offlineServers() }, [])];
const editor = '/operations/servers?server=server-quaternary&edit=1';

const reveal = (label: string) => async (page: Page, secret: string) => {
    await page.getByLabel(label, { exact: true }).fill(secret);
    await page.getByRole('button', { name: `Show ${label}` }).click();
};

const places: Place[] = [
    { name: 'a variable value in the list', path: '/admin/variables', handlers: variables, target: page => page.locator('.lt .vr').first().locator('.v') },
    { name: 'a variable value in the phone list', path: '/admin/variables', size: phone, handlers: variables, target: page => page.locator('.lt .vr').first().locator('.v') },
    { name: 'the variable edit input', path: '/admin/variables', handlers: variables, show: page => page.getByRole('button', { name: 'Edit BUILD_TOKEN' }).click(), target: page => page.getByRole('textbox', { name: 'Value of BUILD_TOKEN' }) },
    { name: 'the variable edit input on a phone', path: '/admin/variables', size: phone, handlers: variables, show: page => page.getByRole('button', { name: 'Edit BUILD_TOKEN' }).click(), target: page => page.getByRole('textbox', { name: 'Value of BUILD_TOKEN' }) },
    { name: 'the variable Item field', path: '/admin/variables', handlers: variables, show: (page, secret) => page.getByRole('textbox', { name: 'Item' }).fill(secret), target: page => page.getByRole('textbox', { name: 'Item' }) },
    { name: 'the variable search field', path: '/admin/variables', handlers: variables, show: (page, secret) => page.getByRole('textbox', { name: 'Find a key or value' }).fill(secret), target: page => page.getByRole('textbox', { name: 'Find a key or value' }) },
    { name: 'the variable search heading', path: '/admin/variables', handlers: variables, show: (page, secret) => page.getByRole('textbox', { name: 'Find a key or value' }).fill(secret), target: page => page.locator('.vg') },
    ...['Server password', 'Admin password'].flatMap((label): Place[] => [
        { name: `the hidden ${label} field`, path: editor, handlers: servers, show: (page, secret) => page.getByLabel(label, { exact: true }).fill(secret), target: page => page.getByLabel(label, { exact: true }) },
        { name: `the revealed ${label} field`, path: editor, handlers: servers, show: reveal(label), target: page => page.getByLabel(label, { exact: true }) },
        { name: `the ${label} tile of a server`, path: '/operations/servers?server=server-quaternary', handlers: servers, target: page => page.locator('.tile', { hasText: label }) }
    ]),
    { name: 'an old variable entry in the audit log', path: '/admin/audit', handlers: secret => [http.get(`${apiUrl}/logging/audit`, () => HttpResponse.json(paged([{ id: 'a1', timestamp, who: 'Hartley', level: 1, message: `VariableItem 'BUILD_TOKEN' updated from 'old' to '${secret()}'` }])))], target: page => page.getByText("VariableItem 'BUILD_TOKEN'") },
    { name: 'an old variable entry in the phone audit log', path: '/admin/audit', size: phone, handlers: secret => [http.get(`${apiUrl}/logging/audit`, () => HttpResponse.json(paged([{ id: 'a1', timestamp, who: 'Hartley', level: 1, message: `VariableItem 'BUILD_TOKEN' updated from 'old' to '${secret()}'` }])))], target: page => page.getByText("VariableItem 'BUILD_TOKEN'") },
    { name: 'a reset link in the error log', path: '/admin/errors', handlers: secret => [http.get(`${apiUrl}/logging/error`, () => HttpResponse.json(paged([{ id: 'e1', timestamp, level: 2, message: 'Failed', exception: '', statusCode: 400, method: 'POST', url: `/auth/passwordReset/${secret()}`, endpointName: '', userId: '', name: '' }])))], show: page => page.getByText('Failed').click(), target: page => page.locator('dd') }
];

for (const place of places) {
    test(`${place.name} is hidden from the stored image and details`, async ({ page }) => {
        await page.setViewportSize(place.size ?? desktop);
        let secret = '';
        const sent = await allow(page, [], { role: 'admin', extra: place.handlers(() => secret) });
        const images: string[] = [];
        for (secret of secrets) {
            await page.goto(place.path);
            await expect(page.getByTestId('feedback-trigger')).toBeVisible();
            await place.show?.(page, secret);
            const target = place.target(page);
            await target.evaluate(node => node.scrollIntoView({ block: 'center' }));
            await page.waitForLoadState('networkidle');
            const box = await target.boundingBox();
            if (!box) throw new Error(`${place.name} has no box`);
            await startCapture(page);
            await pin(page, box.x + 4, box.y + box.height / 2);
            await submit(page);
            const body = sent.at(-1) as Sent;
            writeFileSync(test.info().outputPath(`stored-${images.length}.jpg`), Buffer.from(body.screenshotBase64, 'base64'));
            expect(body.pins[0].locator?.cssPath).toMatch(/\S/);
            expect.soft(JSON.stringify(body)).not.toContain(secret);
            images.push(body.screenshotBase64);
        }
        expect(images[1] === images[0], `${place.name}: the stored pixels change with the secret value`).toBe(true);
    });
}

test('a pin on a row keeps its other text and leaves out the secret inside it', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent = await allow(page, [], { role: 'admin', extra: variables(() => secrets[1]) });
    await page.goto('/admin/variables');
    const box = await page.locator('.lt .vr').first().boundingBox();
    if (!box) throw new Error('the variable row has no box');
    await startCapture(page);
    await pin(page, box.x + 5, box.y + 4);
    await submit(page);
    expect((sent[0] as Sent).pins[0].locator?.text).toBe('BUILD_TOKENEditDelete');
});

test('one-time codes are left out of the stored route', async ({ page }) => {
    const sent = await allow(page);
    await page.goto('/home?validation=zq-one-time&token=zq-one-time&tab=dropped&page=2');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await startCapture(page);
    await pin(page, 40, 160);
    await submit(page);
    expect((sent[0] as Sent).route).toBe('/home?page=2');
});

test('console errors are stored as a name and a time, never as text', async ({ page }) => {
    const sent = await allow(page);
    await page.goto('/home');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await recording(page);
    await page.evaluate(() => {
        for (const text of [
            'Login failed: token zq-short-1', '{"password":"zq-short-1"}', 'password: hunter2 was rejected', 'Authorization: Basic dXNlcjpwYXNz',
            'Set-Cookie: session=zq-short-1; Path=/', 'x-api-key zq-short-1', 'bearer:zq-short-1', 'TeamSpeak code 483920 did not match'
        ]) console.error(text);
        console.error('Query failed', new TypeError('token zq-short-1'));
        const named = new Error('hidden');
        named.name = 'token zq-short-1';
        console.error(named);
    });
    await startCapture(page);
    await pin(page, 40, 160);
    await submit(page);
    const body = sent[0] as Sent;
    const plain = 'console.error at 2026-12-07T19:30:12.000Z';
    expect(body.consoleErrors).toEqual([...Array.from({ length: 8 }, () => plain), 'TypeError at 2026-12-07T19:30:12.000Z', plain]);
    expect(JSON.stringify({ ...body, screenshotBase64: '' })).not.toMatch(/zq-short-1|hunter2|dXNlcjpwYXNz|483920/);
});
