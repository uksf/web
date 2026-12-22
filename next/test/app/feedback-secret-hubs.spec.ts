import { expect, test } from '@playwright/test';
import { http } from 'msw';
import { ok, openApplication, teamspeakClients } from './application/fixtures';
import { expectHidden, feedbackHandlers } from './feedback-harness';
import { apiUrl, mockApi } from './mock-api';
import { serversHandlers } from './ops-servers/servers-fixtures';

test('a TeamSpeak confirmation code is hidden from the stored image and details', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1400 });
    const sent: unknown[] = [];
    const { hubs } = await openApplication(page, 'teamspeak', [
        http.get(`${apiUrl}/teamspeak/5`, () => ok()),
        ...feedbackHandlers(sent)
    ]);
    await expect.poll(() => hubs.connected('teamspeakClients')).toBe(true);
    await page.waitForLoadState('networkidle');
    hubs.send('teamspeakClients', 'ReceiveClients', teamspeakClients);
    await page.getByRole('combobox', { name: 'TeamSpeak name' }).click();
    await page.getByRole('option', { name: 'Tom Mercer' }).click();
    await page.getByRole('button', { name: 'Request Code' }).click();
    const code = page.getByLabel('Enter confirmation code');
    await expectHidden(page, sent, code, async secret => { await code.fill(secret); await code.blur(); await expect(code).toHaveValue(secret); });
});

test('a server log line with a password is hidden from the stored image and details', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const sent: unknown[] = [];
    const { hubs } = await mockApi(page, { role: 'admin', extra: [...feedbackHandlers(sent), ...serversHandlers({}, [])] });
    await page.goto('/operations/servers?log=server-main');
    const line = page.getByTestId('log-lines').getByText('-password=');
    await expectHidden(page, sent, line, async secret => {
        await expect(async () => {
            hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', ['INFO: start', `arma3server -client -password=${secret} -port=2302`], 0, true);
            await expect(line).toContainText(secret, { timeout: 500 });
        }).toPass();
    });
});

for (const [name, size] of Object.entries({ desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 1100 } })) {
    test(`every ${name} server log line and the log search are hidden, and the times stay`, async ({ page }) => {
        await page.setViewportSize(size);
        const sent: unknown[] = [];
        const { hubs } = await mockApi(page, { role: 'admin', extra: [...feedbackHandlers(sent), ...serversHandlers({}, [])] });
        await page.goto('/operations/servers?log=server-main');
        if (name === 'phone') await page.getByRole('button', { name: 'Times' }).click();
        const lines = page.getByTestId('log-lines');
        const line = lines.getByText('body');
        await expectHidden(page, sent, line, async secret => {
            await expect(async () => {
                hubs.send('servers', 'ReceiveLogContent', 'server-main', 'Server', ['10:00:01 INFO: start', `10:00:02 body ${secret}`], 0, true);
                await expect(line).toContainText(secret, { timeout: 500 });
            }).toPass();
        }, ['zq-iiii', `zq-${'WMWM'.repeat(60)}`]);
        const search = page.getByRole('textbox', { name: 'Search the log' });
        await expectHidden(page, sent, search, async secret => { await search.fill(secret); await expect(search).toHaveValue(secret); });
        const shown = await lines.evaluate(async (node, path) => {
            const { secretNode } = await import(path);
            return [...node.querySelectorAll('.r-ts')].map(stamp => secretNode(stamp) ? 'hidden' : stamp.textContent?.trim());
        }, '/src/app/shell/feedback-redact.ts');
        expect(shown).toEqual(['10:00:01', '10:00:02']);
    });
}
