import { expect, test, type Locator, type Page } from '@playwright/test';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { paged } from './admin/log-fixtures';
import { allow, expectHidden, startCapture } from './feedback-harness';
import { apiUrl } from './mock-api';
import { defaultData, modpackHandlers } from './modpack/mock-modpack';

const desktop = { width: 1440, height: 1100 };
const tablet = { width: 1000, height: 1100 };
const phone = { width: 390, height: 1400 };
const timestamp = '2026-12-07T10:00:00Z';
const opaque = ['iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii1', 'WMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWMWM2'];
const jwts = ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.iiii', `eyJhbGciOiJIUzI1NiJ9.${'eyJzdWIiOiJXTVdN'.repeat(30)}.WMWM`];
const bearers = ['Bearer zq-short-1', `Bearer ${'Zq9Zq9Zq9 '.repeat(50)}zq-long-end`];
const lines = ['zq-short', `${'zq-first-line '.repeat(40)}\n${'zq-second-line '.repeat(30)}`];

type Case = { name: string; path: string; size?: typeof desktop; secrets: string[]; handlers: (secret: () => string) => RequestHandler[]; show?: (page: Page, secret: string) => Promise<unknown>; target: (page: Page) => Locator };

const log = (kind: string, row: (secret: string) => Record<string, unknown>) => (secret: () => string) => [
    http.get(`${apiUrl}/logging/${kind}`, () => HttpResponse.json(paged([{ id: 'r1', timestamp, level: 1, ...row(secret()) }, { id: 'r2', timestamp, level: 1, ...row('steady') }])))
];
const errorLog = (row: (secret: string) => Record<string, unknown>) => log('error', secret => ({ message: 'The request was refused', exception: '', statusCode: 400, method: 'GET', url: '', endpointName: 'SteamConnection', userId: '', name: '', ...row(secret) }));
const audit = log('audit', message => ({ who: 'Hartley', message }));
const discord = log('discord', message => ({ discordUserEventType: 4, instigatorId: '1', instigatorName: 'Hartley', channelName: '', name: '', message }));
const steam = errorLog(secret => ({ url: `/steamconnection/challenge/${secret}` }));
const openFirst = (page: Page) => page.locator('.lr:not(.lh), .qr').first().click();
const cardMessage = (page: Page) => page.locator('.qr p').first().locator(':scope > span').last();
const lastSpan = (page: Page) => page.locator('.lr:not(.lh)').first().locator(':scope > span').last();
const builds = (secret: () => string) => {
    const data = defaultData();
    const build = data.devBuilds.find(item => item.buildResult === 2);
    if (!build) throw new Error('no failed build in the fixtures');
    const steps = () => build.steps.map(step => ({ ...step, logs: step.logs.map((item, index) => index === step.logs.length - 1 ? { ...item, text: secret() } : item) }));
    return [http.get(`${apiUrl}/modpack/builds/${build.id}`, () => HttpResponse.json({ ...build, steps: steps() })), ...modpackHandlers(data, [])];
};
const failedBuild = defaultData().devBuilds.find(item => item.buildResult === 2)?.id;
const refuse = (path: string) => (secret: () => string) => [http.get(`${apiUrl}${path}`, () => HttpResponse.json({ error: secret(), statusCode: 500 }, { status: 500 }))];

const cases: Case[] = [
    { name: 'a Steam challenge path in an open error entry', path: '/admin/errors', secrets: opaque, handlers: steam, show: openFirst, target: page => page.locator('dd').first() },
    { name: 'a Steam challenge path in an open tablet error entry', path: '/admin/errors', size: tablet, secrets: opaque, handlers: steam, show: openFirst, target: page => page.locator('dd').first() },
    { name: 'an exception in an open error entry', path: '/admin/errors', secrets: lines, handlers: errorLog(exception => ({ exception })), show: openFirst, target: page => page.locator('dd').last() },
    { name: 'a JWT in an open error message', path: '/admin/errors', secrets: jwts, handlers: errorLog(message => ({ message })), show: openFirst, target: lastSpan },
    { name: 'a JWT in the audit log', path: '/admin/audit', secrets: jwts, handlers: audit, target: lastSpan },
    { name: 'a bearer credential in an open audit entry', path: '/admin/audit', secrets: bearers, handlers: audit, show: openFirst, target: lastSpan },
    { name: 'a bearer credential in an open phone audit card', path: '/admin/audit', size: phone, secrets: bearers, handlers: audit, show: openFirst, target: cardMessage },
    { name: 'a JWT in an open phone error card', path: '/admin/errors', size: phone, secrets: jwts, handlers: errorLog(message => ({ message })), show: openFirst, target: cardMessage },
    { name: 'a Steam challenge path in an open phone error card', path: '/admin/errors', size: phone, secrets: opaque, handlers: steam, show: openFirst, target: page => page.locator('dd').first() },
    { name: 'a bearer credential in a phone application log card', path: '/admin/logs', size: phone, secrets: bearers, handlers: log('basic', message => ({ message })), target: cardMessage },
    { name: 'a deleted message in a phone Discord card', path: '/admin/discord', size: phone, secrets: lines, handlers: discord, target: cardMessage },
    { name: 'a bearer credential in the application log', path: '/admin/logs', secrets: bearers, handlers: log('basic', message => ({ message })), target: lastSpan },
    { name: 'a bearer credential in the tablet application log', path: '/admin/logs', size: tablet, secrets: bearers, handlers: log('basic', message => ({ message })), target: lastSpan },
    { name: 'a deleted message in the Discord log', path: '/admin/discord', secrets: lines, handlers: discord, target: lastSpan },
    { name: 'a deleted message in the tablet Discord log', path: '/admin/discord', size: tablet, secrets: lines, handlers: discord, target: lastSpan },
    {
        name: 'an audit search that is in the address', path: '/admin/audit', secrets: ['zq-search-ii', `zq-search-${'w'.repeat(60)}`], handlers: audit,
        show: async (page, secret) => {
            await page.getByRole('textbox', { name: 'Filter' }).fill(secret);
            await expect(page).toHaveURL(new RegExp(`filter=${secret}`));
        },
        target: page => page.getByRole('textbox', { name: 'Filter' })
    },
    { name: 'build output', path: `/modpack/builds-dev?build=${failedBuild}&log=true`, secrets: lines, handlers: builds, target: page => page.getByRole('log').locator('[data-line] > span').last() },
    { name: 'phone build output', path: `/modpack/builds-dev?build=${failedBuild}&log=true`, size: phone, secrets: lines, handlers: builds, target: page => page.getByRole('log').locator('[data-line] > span').last() },
    { name: 'the output of a failed build step', path: `/modpack/builds-dev?build=${failedBuild}`, secrets: lines, handlers: builds, target: page => page.locator('.ferr2 pre') },
    { name: 'the API error text of a page that did not load', path: '/admin/variables', secrets: lines, handlers: refuse('/variables'), target: page => page.locator('.app-state.failed > span') },
    { name: 'the error of a failed backup', path: '/admin/backups', secrets: lines, handlers: secret => [http.get(`${apiUrl}/backups/entries`, () => HttpResponse.json([])), http.get(`${apiUrl}/backups/runs`, () => HttpResponse.json([{ id: 'b1', started: timestamp, state: 2, fileCount: 1, archiveBytes: 1, archiveName: 'a.zip', driveFileId: '', error: secret() }]))], target: page => page.locator('.rw .er') },
    {
        name: 'the API error text in a message', path: '/admin/tools', secrets: lines,
        handlers: secret => [http.delete(`${apiUrl}/discord/commands/newGithubIssue`, () => HttpResponse.json({ error: secret(), statusCode: 500 }, { status: 500 }))],
        show: async page => {
            await page.getByRole('button', { name: 'Run Delete Discord Github Issue Command' }).click();
            await expect(page.getByRole('dialog').getByRole('heading')).toBeVisible();
        },
        target: page => page.locator('.app-dialogs h3')
    }
];

for (const item of cases) {
    test(`${item.name} is hidden from the stored image and details`, async ({ page }) => {
        await page.setViewportSize(item.size ?? desktop);
        let current = '';
        const sent = await allow(page, [], { role: 'admin', extra: item.handlers(() => current) });
        await expectHidden(page, sent, item.target(page), async secret => {
            current = secret;
            await page.goto(item.path);
            await expect(page.getByTestId('feedback-trigger')).toBeVisible();
            await item.show?.(page, secret);
            await expect(item.target(page)).toBeVisible();
            await page.waitForLoadState('networkidle');
        }, item.secrets);
    });
}

test('a log keeps its time, level and row positions in the stored copy', async ({ page }) => {
    await page.setViewportSize(desktop);
    await allow(page, [], { role: 'admin', extra: log('basic', message => ({ message }))(() => 'body') });
    await page.goto('/admin/logs');
    const row = page.locator('.lr:not(.lh)').first();
    const before = await row.boundingBox();
    await startCapture(page);
    expect(await row.boundingBox()).toEqual(before);
    const copied = await row.evaluate(async (node, path) => {
        const { secretNode } = await import(path);
        return [...node.children].map(cell => secretNode(cell) ? 'hidden' : cell.textContent);
    }, '/src/app/shell/feedback-redact.ts');
    expect(copied).toEqual(['7 Dec 2026, 10:00:00', 'INFO', 'hidden']);
});

test('a long build log is back at its scroll position after a capture', async ({ page }) => {
    await page.setViewportSize(desktop);
    await allow(page, [], { role: 'admin', extra: builds(() => 'long output\n'.repeat(300)) });
    await page.goto(`/modpack/builds-dev?build=${failedBuild}&log=true`);
    const log = page.getByRole('log');
    await log.locator('[data-line]').filter({ hasText: 'long output' }).last().click();
    await log.evaluate(node => { node.scrollTop = node.scrollHeight; });
    const position = () => log.evaluate(node => node.scrollTop);
    await expect.poll(position).toBeGreaterThan(400);
    const before = await position();
    await startCapture(page);
    expect(await position()).toBeLessThan(before);
    await page.getByRole('button', { name: 'Cancel' }).last().click();
    await expect(page.locator('.feedback-layer')).toHaveCount(0);
    expect(await position()).toBe(before);
});
