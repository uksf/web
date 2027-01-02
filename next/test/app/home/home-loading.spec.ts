import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { homeData, homeNow } from './home-fixtures';

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    test(`the loading panel puts its bars where the op text lands at ${width}px, without asking for WARNO text`, async ({ page }, info) => {
        let release = () => undefined as void;
        const held = new Promise<void>(resolve => { release = resolve; });
        const missionUrls: string[] = [];
        page.on('request', request => { if (request.method() === 'GET' && request.url().startsWith(`${apiUrl}/campaigns/c1/missions`)) missionUrls.push(request.url()); });
        await page.setViewportSize({ width, height });
        await page.clock.setFixedTime(homeNow);
        await mockApi(page, { role: 'member', extra: [
            http.get(`${apiUrl}/campaigns`, async () => { await held; return HttpResponse.json([{ id: 'c1', name: 'Iron Wake', status: 0 }]); }), ...homeData()
        ] });
        await page.goto('/home');
        const hero = page.getByTestId('hero');
        const tops = () => hero.evaluate(panel => ['.k', 'h1', '.meta'].map(part => Math.round(panel.querySelector(`.tx ${part}`)!.getBoundingClientRect().top)));
        await expect(hero.getByRole('status')).toHaveText('Loading operations');
        await expect(hero.locator('canvas[data-sand]')).toHaveAttribute('data-ready', '1');
        await expect(hero.locator('canvas[data-sand]')).not.toHaveAttribute('data-tone');
        const weekHeading = () => page.getByTestId('week').evaluate(panel => {
            const box = panel.getBoundingClientRect();
            const heading = panel.querySelector('h2')!.getBoundingClientRect();
            return [Math.round(heading.left - box.left), Math.round(heading.top - box.top)];
        });
        const weekLoading = await weekHeading();
        const loading = await tops();
        await page.screenshot({ path: info.outputPath('loading.png') });
        release();
        await expect(hero.getByRole('heading')).toHaveText('Iron Wake 2');
        const loaded = await tops();
        expect(await weekHeading()).toEqual(weekLoading);
        await page.screenshot({ path: info.outputPath('loaded.png') });
        loading.forEach((top, index) => expect(Math.abs(top - loaded[index]!), `${loading} then ${loaded}`).toBeLessThanOrEqual(1));
        expect(missionUrls).toEqual([`${apiUrl}/campaigns/c1/missions?summary=true`]);
    });
}
