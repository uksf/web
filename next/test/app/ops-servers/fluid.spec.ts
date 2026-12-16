import { expect, test, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow } from '../control-audit';
import { mockApi } from '../mock-api';
import { npcsHandlers } from './npcs-fixtures';
import { serversHandlers, type Call } from './servers-fixtures';

const widths = [320, 480, 640, 800, 1024, 1280, 1440, 1920];
const ready: Record<string, (page: Page) => Locator> = {
    '/operations/servers': page => page.getByRole('link', { name: /Quaternary/ }).first(),
    '/operations/servers?log=server-main': page => page.getByRole('textbox', { name: 'Search the log' }),
    '/operations/servers?add=1': page => page.getByRole('form', { name: 'New server' }),
    '/operations/npcs?upload=1': page => page.getByText('Source sample', { exact: true }),
    '/operations/servers?server=server-quaternary&edit=1': page => page.getByRole('form', { name: 'Edit Quaternary' }),
    '/operations/npcs': page => page.getByTestId('voice-list').getByRole('link', { name: /Dmitri/ }),
    '/operations/npcs?voice=dmitri': page => page.getByTestId('voice-detail').getByText('Dmitri').first()
};
const paths = Object.keys(ready);

test('the servers and NPC pages never scroll sideways from 320 to 1920 wide', async ({ page }) => {
    test.setTimeout(180_000);
    const calls: Call[] = [];
    await page.clock.setFixedTime(new Date('2026-12-12T20:00:00Z'));
    await mockApi(page, { role: 'admin', extra: [...serversHandlers({}, calls), ...npcsHandlers({}, calls)] });
    const measured: string[] = [];
    for (const path of paths) {
        await page.goto(path);
        await expect(ready[path](page)).toBeVisible();
        for (const width of widths) {
            await page.setViewportSize({ width, height: 900 });
            measured.push(`${path} at ${width}px: ${await horizontalOverflow(page)}px`);
        }
    }
    expect(measured).toEqual(paths.flatMap(path => widths.map(width => `${path} at ${width}px: 0px`)));
});
