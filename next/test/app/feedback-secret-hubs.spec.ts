import { writeFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { http } from 'msw';
import { ok, openApplication, teamspeakClients } from './application/fixtures';
import { feedbackHandlers, pin, startCapture, submit, type Sent } from './feedback-harness';
import { apiUrl, mockApi } from './mock-api';
import { serversHandlers } from './ops-servers/servers-fixtures';

const secrets = ['zq-iiii', 'zq-WWWWWWWWWWWW-long'];

async function expectHidden(page: Page, sent: unknown[], target: Locator, show: (secret: string) => Promise<void>) {
    const images: string[] = [];
    for (const secret of secrets) {
        await show(secret);
        const box = await target.boundingBox();
        if (!box) throw new Error(`${target} has no box`);
        await startCapture(page);
        await pin(page, box.x + 4, box.y + box.height / 2);
        await submit(page);
        await expect(page.locator('.feedback-layer')).toHaveCount(0);
        const body = sent.at(-1) as Sent;
        expect(JSON.stringify(body).includes(secret), `${target}: the stored details contain the secret value`).toBe(false);
        writeFileSync(test.info().outputPath(`stored-${images.length}.jpg`), Buffer.from(body.screenshotBase64, 'base64'));
        images.push(body.screenshotBase64);
    }
    expect(images[1] === images[0], `${target}: the stored pixels change with the secret value`).toBe(true);
}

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
