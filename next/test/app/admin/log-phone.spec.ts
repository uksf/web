import { expect, test, type Locator, type Page } from '@playwright/test';
import { adminApi, route } from './admin-mocks';
import { auditRows, basicRows, discordRows, errorRows, paged } from './log-fixtures';
import { variableItems } from './page-fixtures';

async function openPhone(page: Page, path: string) {
    await page.setViewportSize({ width: 375, height: 812 });
    await adminApi(page, recorder => [
        route(recorder, 'get', '/logging/audit', paged(auditRows)),
        route(recorder, 'get', '/logging/error', paged(errorRows)),
        route(recorder, 'get', '/logging/basic', paged(basicRows)),
        route(recorder, 'get', '/logging/discord', paged(discordRows)),
        route(recorder, 'get', '/variables', variableItems)
    ]);
    await page.goto(path);
}

async function hitText(text: Locator) {
    await text.evaluate(element => element.scrollIntoView({ block: 'center' }));
    return text.evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const letters = range.getClientRects()[0], box = element.getBoundingClientRect();
        const hit = (x: number) => element.contains(document.elementFromPoint(x, letters.y + letters.height / 2));
        const right = Math.min(letters.right, box.right);
        return { start: hit(letters.x + 3), end: hit(right - 3), inside: box.left >= 0 && box.right <= window.innerWidth, readable: right - letters.x };
    });
}

const pages = [
    ['/admin/audit', auditRows[0].message, 'SqnLdr.Hartley.J', '26/10 21:08:17', "Game server stopped 'Main'"],
    ['/admin/errors', errorRows[0].message, 'SqnLdr.Hartley.J', '23/10 01:52:54', "400 POST Server is not running. This shouldn't happen"],
    ['/admin/logs', basicRows[0].message, 'INFO', '26/10 18:54:25', basicRows[0].message],
    ['/admin/discord', discordRows[0].message, 'redwing', '17/10 14:23:00', 'JOINED Joined (No connected account)']
];

for (const [path, message, title, time, line] of pages) {
    test(`${path} lists readable cards that open and close at 375px`, async ({ page }) => {
        await openPhone(page, path);
        const text = page.getByText(message, { exact: true }).first();
        await expect(text).toBeAttached();
        const hit = await hitText(text);
        expect(hit).toMatchObject({ start: true, end: true, inside: true });
        expect(hit.readable, `${path} message is ${hit.readable}px wide`).toBeGreaterThan(90);
        const card = page.locator('.qr').first();
        await expect(card.locator('b')).toHaveText(title);
        await expect(card.locator('.w .mono')).toHaveText(time);
        await expect(card.locator('p')).toHaveText(line);
        await expect(card).toHaveAttribute('aria-expanded', 'false');
        await text.click();
        await expect(card).toHaveAttribute('aria-expanded', 'true');
        const overflow = await page.evaluate(() => [document.documentElement, document.querySelector('#main')!, document.querySelector('.pn.lt')!].map(element => element.scrollWidth - element.clientWidth));
        expect(overflow, `${path} overflow of the page, main and panel`).toEqual([0, 0, 0]);
        await text.click();
        await expect(card).toHaveAttribute('aria-expanded', 'false');
    });
}

test('/admin/errors opens the request detail and its copy control at 375px', async ({ page }) => {
    await openPhone(page, '/admin/errors');
    const card = page.locator('.qr').nth(2);
    await card.click();
    await expect(page.locator('.lx dl')).toContainText('URL/modpack/builds/963/rebuild');
    await expect(page.locator('.lx dl')).toContainText('ExceptionNullReferenceException');
    expect(await hitText(page.getByRole('button', { name: 'Copy entry' }))).toMatchObject({ start: true, end: true, inside: true });
    if (process.env.PROBE_OUT) await page.screenshot({ path: `${process.env.PROBE_OUT}/errors-open.png` });
    await card.click();
    await expect(page.locator('.lx')).toHaveCount(0);
});

test('/admin/variables keeps every row and its actions on screen at 375px', async ({ page }) => {
    await openPhone(page, '/admin/variables');
    const rows = page.locator('.lt .vr');
    await expect(rows.first()).toBeVisible();
    for (const row of await rows.all()) {
        const label = await row.locator('.mono').textContent();
        for (const text of [row.locator('.mono'), row.locator('.v'), row.getByRole('button', { name: 'Edit' }), row.getByRole('button', { name: 'Delete' })]) {
            expect(await hitText(text), `${label} ${await text.textContent()}`).toMatchObject({ start: true, end: true, inside: true });
        }
    }
});
