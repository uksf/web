import { expect, test, type Page } from '@playwright/test';
import { mockModpack, type ModpackData } from './mock-modpack';

const stepNames = ['Clean folders', 'Pull Sources', 'Build ACE', 'Build ACRE', 'Build Air', 'Build UKSF', 'Patch Dependencies', 'Signatures', 'Deploy', 'Keys', 'CBA Settings', 'Build Repo', 'RC Smoke'];
const longLine = `Server log ${'word '.repeat(120)}${'x'.repeat(600)}`;

function buildWithEveryStep(data: ModpackData) {
    const build = data.devBuilds[1];
    const template = build.steps[0];
    build.steps = stepNames.map((name, index) => ({ ...template, name, index, logs: [{ text: longLine, colour: '' }] }));
}

const scrollsItself = (page: Page, selector: string) => page.locator(selector).evaluate(list => list.scrollHeight > list.clientHeight + 1);

for (const height of [1000, 820, 600]) {
    test(`the build view shows every step without its own scrollbar at ${height}px`, async ({ page }) => {
        await page.setViewportSize({ width: 1512, height });
        const { data } = await mockModpack(page, 'admin', buildWithEveryStep);
        await page.goto(`/modpack/builds-dev?build=${data.devBuilds[1].id}&log=true`);
        await expect(page.getByRole('navigation', { name: 'Build steps' }).getByRole('button')).toHaveCount(stepNames.length);
        expect(await scrollsItself(page, '.lgs')).toBe(false);
    });
}

test('the build page leaves scrolling the steps to the page', async ({ page }) => {
    await page.setViewportSize({ width: 1512, height: 600 });
    const { data } = await mockModpack(page, 'admin', buildWithEveryStep);
    await page.goto(`/modpack/builds-dev?build=${data.devBuilds[1].id}`);
    await expect(page.locator('.mbs a')).toHaveCount(stepNames.length);
    expect(await scrollsItself(page, '.mbs')).toBe(false);
});

test('long log lines wrap inside the log', async ({ page }) => {
    await page.setViewportSize({ width: 1512, height: 820 });
    const { data } = await mockModpack(page, 'admin', buildWithEveryStep);
    await page.goto(`/modpack/builds-dev?build=${data.devBuilds[1].id}&log=true`);
    const log = page.getByRole('log');
    await expect(log).toContainText('Server log');
    expect(await log.evaluate(box => box.scrollWidth - box.clientWidth)).toBe(0);
    expect(await log.locator('[data-line="0"]').evaluate(line => line.getBoundingClientRect().height)).toBeGreaterThan(40);
});

for (const height of [820, 600]) {
    test(`a long log scrolls inside its panel, level with the steps, at ${height}px`, async ({ page }) => {
        await page.setViewportSize({ width: 1512, height });
        const { data } = await mockModpack(page, 'admin', (change) => {
            buildWithEveryStep(change);
            for (const step of change.devBuilds[1].steps) step.logs = Array.from({ length: 300 }, () => ({ text: longLine, colour: '' }));
        });
        await page.goto(`/modpack/builds-dev?build=${data.devBuilds[1].id}&log=true`);
        await expect(page.getByRole('log')).toContainText('Server log');
        expect(await scrollsItself(page, '.lgp .lgb')).toBe(true);
        const bottom = (selector: string) => page.locator(selector).evaluate((box) => Math.round(box.getBoundingClientRect().bottom));
        expect(await bottom('.lgp')).toBe(await bottom('.lgs'));
        expect(Math.abs((await bottom('.lgp .lgb')) - (await bottom('.lgp')))).toBeLessThanOrEqual(1);
    });
}
