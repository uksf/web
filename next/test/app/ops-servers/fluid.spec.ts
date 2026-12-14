import { expect, test } from '@playwright/test';
import { horizontalOverflow } from '../control-audit';
import { mockApi } from '../mock-api';
import { npcsHandlers } from './npcs-fixtures';
import { serversHandlers, type Call } from './servers-fixtures';

const widths = [320, 480, 640, 800, 1024, 1280, 1440, 1920];
const paths = ['/operations/servers', '/operations/servers?log=server-main', '/operations/servers?add=1', '/operations/npcs?upload=1', '/operations/servers?server=server-quaternary&edit=1', '/operations/npcs', '/operations/npcs?voice=dmitri'];

test('the servers and NPC pages never scroll sideways from 320 to 1920 wide', async ({ page }) => {
    test.setTimeout(180_000);
    const calls: Call[] = [];
    await page.clock.setFixedTime(new Date('2026-12-12T20:00:00Z'));
    await mockApi(page, { role: 'admin', extra: [...serversHandlers({}, calls), ...npcsHandlers({}, calls)] });
    const measured: string[] = [];
    for (const path of paths) {
        await page.goto(path);
        await expect(page.locator('#main .ops-page')).toBeVisible();
        for (const width of widths) {
            await page.setViewportSize({ width, height: 900 });
            measured.push(`${path} at ${width}px: ${await horizontalOverflow(page)}px`);
        }
    }
    expect(measured).toEqual(paths.flatMap(path => widths.map(width => `${path} at ${width}px: 0px`)));
});
