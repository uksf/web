import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { allow, pin, startCapture, submit, type Sent } from './feedback-harness';
import { apiUrl } from './mock-api';

const halfPair = /[\ud800-\udfff]/u;

async function pinOver(page: Page, name: string, box: { x: number; y: number; width: number; height: number } | null, n: number) {
    if (!box) throw new Error(`${name} has no box`);
    await pin(page, box.x + box.width / 2, box.y + box.height / 2, n);
}

test('an open profile menu stays open while pins are placed', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 1200 });
    const sent = await allow(page);
    await page.goto('/home');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.getByRole('button', { name: 'Profile menu' }).click();
    const menu = page.locator('[role="menu"]');
    const item = page.locator('[role="menuitem"]', { hasText: 'New LOA' });
    await startCapture(page);
    await pin(page, 300, 600);
    await expect(menu).toBeVisible();
    await pinOver(page, 'the New LOA item', await item.boundingBox(), 2);
    await expect(menu).toBeVisible();
    await submit(page);
    expect((sent[0] as Sent).pins[1].locator?.text).toContain('New LOA');
});

test('an open Select stays open while pins are placed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 1400 });
    const sent = await allow(page, [], { role: 'admin', extra: [http.get(`${apiUrl}/variables`, () => HttpResponse.json([{ key: 'BUILD_A', item: 1 }, { key: 'DISCORD_A', item: 2 }]))] });
    await page.goto('/admin/variables');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.getByRole('combobox', { name: 'Group' }).click();
    const option = page.locator('[role="option"]', { hasText: 'DISCORD' });
    await startCapture(page);
    await pin(page, 200, 120);
    await expect(option).toBeVisible();
    await pinOver(page, 'the DISCORD option', await option.boundingBox(), 2);
    await expect(option).toBeVisible();
    await submit(page);
    expect((sent[0] as Sent).pins[1].locator).toMatchObject({ role: 'option', text: 'DISCORD' });
});

const closers = {
    Cancel: (page: Page) => page.getByRole('button', { name: 'Cancel' }).click(),
    Escape: (page: Page) => page.keyboard.press('Escape')
};

for (const [name, close] of Object.entries(closers)) {
    test(`${name} while the image is made sends nothing`, async ({ page }) => {
        const sent = await allow(page);
        await page.goto('/home');
        await page.evaluate(() => {
            const real = HTMLCanvasElement.prototype.toBlob;
            HTMLCanvasElement.prototype.toBlob = function (...args) {
                window.addEventListener('release-encoder', () => real.apply(this, args), { once: true });
                document.documentElement.dataset.encoding = 'held';
            };
        });
        await startCapture(page);
        await pin(page, 40, 160);
        await page.getByRole('button', { name: 'Submit feedback' }).click();
        await expect(page.locator('html')).toHaveAttribute('data-encoding', 'held');
        await close(page);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await page.evaluate(() => window.dispatchEvent(new Event('release-encoder')));
        await page.waitForTimeout(1000);
        expect(sent).toEqual([]);
    });

    test(`${name} while the capture is sent aborts the request`, async ({ page }) => {
        let release = () => undefined as void;
        const held = new Promise<void>(resolve => { release = resolve; });
        let arrived = false;
        await allow(page, [], { role: 'member', extra: [http.post(`${apiUrl}/feedback-captures`, async () => { arrived = true; await held; return HttpResponse.json({ id: 'cap-1' }); })] });
        const failed: string[] = [];
        page.on('requestfailed', request => failed.push(`${request.method()} ${new URL(request.url()).pathname} ${request.failure()?.errorText}`));
        await page.goto('/home');
        await startCapture(page);
        await pin(page, 40, 160);
        await page.getByRole('button', { name: 'Submit feedback' }).click();
        await expect.poll(() => arrived).toBe(true);
        await close(page);
        await expect.poll(() => failed).toContain('POST /feedback-captures net::ERR_ABORTED');
        release();
    });
}

test('the stored route is the page in the image', async ({ page }) => {
    const sent = await allow(page);
    await page.goto('/home');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.getByTestId('side-nav').getByRole('link', { name: 'Units' }).click();
    await expect(page).toHaveURL(/\/units\/orbat$/);
    const imaged = new URL(page.url()).pathname;
    await startCapture(page);
    await pin(page, 40, 160);
    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
    await submit(page);
    expect((sent[0] as Sent).route).toBe(imaged);
});

test('a capture stops at 20 pins and says why', async ({ page }) => {
    const sent = await allow(page);
    await page.goto('/home');
    await startCapture(page);
    for (let n = 1; n <= 21; n += 1) await page.mouse.click(700, 700 - n);
    await expect(page.locator('.feedback-pin')).toHaveCount(20);
    await expect(page.getByText('A capture holds at most 20 pins')).toBeVisible();
    await page.getByRole('textbox', { name: 'Comment 20 text' }).fill('Last one');
    await submit(page);
    expect((sent[0] as Sent).pins.map(item => item.n)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
});

test('a comment stops at 2,000 characters', async ({ page }) => {
    const sent = await allow(page);
    await page.goto('/home');
    await startCapture(page);
    await page.mouse.click(40, 160);
    await page.getByRole('textbox', { name: 'Comment 1 text' }).focus();
    await page.keyboard.insertText('x'.repeat(2100));
    await submit(page);
    expect((sent[0] as Sent).pins[0].comment).toHaveLength(2000);
});

for (const [actual, stored] of [[0.25, 0.5], [9, 8], [1.5, 1.5]]) {
    test(`a pixel ratio of ${actual} is stored as ${stored}`, async ({ page }) => {
        const sent = await allow(page);
        await page.addInitScript(value => Object.defineProperty(window, 'devicePixelRatio', { get: () => value }), actual);
        await page.goto('/home');
        await startCapture(page);
        await pin(page, 40, 160);
        await submit(page);
        expect((sent[0] as Sent).viewport.devicePixelRatio).toBe(stored);
    });
}

test('the alert shows the reason the API gave, cut to 300 whole characters', async ({ page }) => {
    const long = `${'x'.repeat(299)}\u{1F600} tail`;
    await allow(page, [{ status: 400, body: { error: 'route exceeds 500 characters', statusCode: 400 } }, { status: 400, body: { error: long, statusCode: 400 } }]);
    await page.goto('/home');
    await startCapture(page);
    await pin(page, 40, 160);
    await page.getByRole('button', { name: 'Submit feedback' }).click();
    const alert = page.getByRole('alert').locator('span').first();
    await expect(alert).toHaveText('Could not queue this capture: route exceeds 500 characters');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(alert).toHaveText(`Could not queue this capture: ${'x'.repeat(299)}`);
});

test('stored text is never cut through a surrogate pair', async ({ page }) => {
    const sent = await allow(page);
    await page.goto('/home');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.waitForFunction(() => !/native code/.test(String(console.error)));
    await page.evaluate(() => {
        console.error(`${'x'.repeat(299)}\u{1F600} tail`);
        const label = document.createElement('button');
        label.id = 'long-label';
        label.style.cssText = 'position:fixed;z-index:20;left:300px;top:300px;width:300px;height:60px;overflow:hidden';
        label.textContent = `${'y'.repeat(199)}\u{1F600} tail`;
        document.body.append(label);
    });
    await startCapture(page);
    await pin(page, 320, 320);
    await submit(page);
    const body = sent[0] as Sent;
    expect(body.consoleErrors).toEqual(['x'.repeat(299)]);
    expect(body.pins[0].locator).toMatchObject({ name: 'y'.repeat(199), text: 'y'.repeat(199) });
    expect(JSON.stringify(body)).not.toMatch(halfPair);
});

test('a copied node that is not its page node fails the capture', async ({ page }) => {
    await page.goto('/settings.json');
    const messages = await page.evaluate(async path => {
        const { shotClone } = await import(path);
        const report = (live: string, copy: string) => {
            try {
                shotClone(document.createElement(live)).onCloneEachNode(document.createElement(copy));
                return 'accepted';
            } catch (error) {
                return error instanceof Error ? error.message : 'not an error';
            }
        };
        return [report('div', 'div'), report('canvas', 'img'), report('video', 'img'), report('div', 'span')];
    }, '/src/app/shell/feedback-clone.ts');
    expect(messages).toEqual(['accepted', 'accepted', 'accepted', 'screenshot copy is out of step: the page has DIV and the copy has SPAN']);
});
