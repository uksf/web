import { expect, test } from '@playwright/test';
import { auditControls, horizontalOverflow } from '../control-audit';
import { mockApi } from '../mock-api';
import { homeData, homeNow, ironWake1, liveIronWake2, liveNow, runningMain, scheduleHandlers } from './home-fixtures';

const widths = [320, 375, 640, 768, 1024, 1280, 1440, 1920];
const states = [
    { name: 'next op', now: homeNow, data: homeData() },
    { name: 'live op', now: liveNow, data: [runningMain(), ...scheduleHandlers([ironWake1, liveIronWake2]), ...homeData()] }
];

for (const state of states) {
    test(`Home with the ${state.name} has only real controls and no horizontal overflow from 320 to 1920`, async ({ page }) => {
        await page.clock.setFixedTime(state.now);
        await mockApi(page, { role: 'admin', extra: state.data });
        const found: { width: number; problems: unknown[] }[] = [];
        for (const width of widths) {
            await page.setViewportSize({ width, height: 900 });
            await page.goto('/home');
            await page.getByTestId('funding').waitFor();
            await page.getByTestId('week').waitFor();
            const problems: unknown[] = await auditControls(page);
            const overflow = await horizontalOverflow(page);
            if (overflow > 0) problems.push(`horizontal overflow ${overflow}px`);
            if (problems.length) found.push({ width, problems });
        }
        expect(found).toEqual([]);
    });
}
