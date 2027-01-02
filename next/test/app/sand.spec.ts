import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from './mock-api';
import { homeData, homeNow } from './home/home-fixtures';
import type { SandTone } from '../../src/ui/sand';
import type {} from './sand-harness';

type SandWindow = Window & { sandBase?: Record<string, Uint8ClampedArray>; frameWork?: number[] };

const hero = '[data-testid="hero"] canvas[data-sand]';
const pageDust = '.app-shell > .fx canvas[data-sand]';

function watchErrors(page: Page) {
    const errors: string[] = [];
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('pageerror', error => errors.push(error.message));
    return errors;
}

async function openHome(page: Page, motion: 'reduce' | 'no-preference') {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.emulateMedia({ reducedMotion: motion });
    await mockApi(page, { role: 'member', extra: homeData() });
    await page.clock.setFixedTime(homeNow);
    await page.goto('/home');
    await expect(page.getByTestId('countdown')).toBeVisible();
    await expect(page.locator(hero)).toHaveAttribute('data-ready', '1');
    await expect(page.locator(pageDust)).toHaveAttribute('data-ready', '1');
    await page.mouse.move(1430, 995);
    await page.evaluate(() => document.querySelector('[data-px-host]')!.dispatchEvent(new PointerEvent('pointerleave')));
}

async function opaquePixels(page: Page, selector: string) {
    return page.evaluate(selector => {
        const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let opaque = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i]! >= 60) opaque += 1;
        return opaque;
    }, selector);
}

async function keepBase(page: Page, selector: string) {
    await page.evaluate(selector => {
        const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
        const base = ((window as SandWindow).sandBase ??= {});
        base[selector] = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    }, selector);
}

async function changedPixels(page: Page, selector: string) {
    return page.evaluate(selector => {
        const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
        const now = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        const base = (window as SandWindow).sandBase![selector]!;
        let changed = 0;
        for (let i = 0; i < now.length; i += 4) if (now[i] !== base[i] || now[i + 1] !== base[i + 1] || now[i + 2] !== base[i + 2] || now[i + 3] !== base[i + 3]) changed += 1;
        return changed;
    }, selector);
}

async function sweep(page: Page, selector: string, ms: number) {
    const box = (await page.locator(selector).boundingBox())!;
    const end = Date.now() + ms;
    for (let turn = 0; Date.now() < end; turn += 1) {
        const angle = turn * 0.7;
        await page.mouse.move(box.x + box.width * (0.5 + 0.3 * Math.cos(angle)), box.y + box.height * (0.5 + 0.3 * Math.sin(angle)), { steps: 4 });
    }
}

test('hero sand moves under the pointer', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await page.addInitScript(() => {
        const work: number[] = ((window as SandWindow).frameWork = []);
        const request = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = callback => request(now => {
            const start = performance.now();
            callback(now);
            work.push(performance.now() - start);
        });
    });
    await openHome(page, 'no-preference');
    await keepBase(page, hero);
    await page.evaluate(() => { (window as SandWindow).frameWork!.length = 0; });
    await sweep(page, hero, 2000);
    expect(await opaquePixels(page, hero)).toBeGreaterThan(1000);
    expect(await changedPixels(page, hero)).toBeGreaterThan(500);
    expect(errors).toEqual([]);
});

test('idle sand stays still for a second', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await mockApi(page, { role: 'member', extra: homeData() });
    await page.clock.setFixedTime(homeNow);
    await page.goto('/home');
    await expect(page.getByTestId('countdown')).toBeVisible();
    await expect(page.locator(hero)).toHaveAttribute('data-ready', '1');
    await expect(page.locator(pageDust)).toHaveAttribute('data-ready', '1');
    expect(await opaquePixels(page, hero)).toBeGreaterThan(1000);
    expect(await opaquePixels(page, pageDust)).toBeGreaterThan(0);
    await keepBase(page, hero);
    await keepBase(page, pageDust);
    await page.waitForTimeout(1000);
    expect(await changedPixels(page, hero)).toBe(0);
    expect(await changedPixels(page, pageDust)).toBe(0);
    expect(errors).toEqual([]);
});

test('nothing moves under reduced motion', async ({ page }) => {
    const errors = watchErrors(page);
    await openHome(page, 'reduce');
    await keepBase(page, hero);
    await keepBase(page, pageDust);
    expect(await opaquePixels(page, hero)).toBeGreaterThan(1000);
    expect(await opaquePixels(page, pageDust)).toBeGreaterThan(0);
    await sweep(page, hero, 2000);
    expect(await changedPixels(page, hero)).toBe(0);
    expect(await changedPixels(page, pageDust)).toBe(0);
    expect(errors).toEqual([]);
});

async function openHarness(page: Page, tone: SandTone | null) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.route('**/sand-harness', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body><script type="module" src="/test/app/sand-harness.tsx"></script></body>' }));
    await page.goto('/sand-harness');
    await page.waitForFunction(() => 'mountSand' in window);
    await mountTone(page, tone);
}

async function mountTone(page: Page, tone: SandTone | null) {
    await page.evaluate(tone => { window.sandHarness = window.mountSand(tone); }, tone);
    await expect(page.locator('.harness-sand')).toHaveAttribute('data-ready', '1');
}

function grainDrift(page: Page, hex: string) {
    return page.evaluate(hex => {
        const expected = [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16));
        const canvas = document.querySelector<HTMLCanvasElement>('.harness-sand')!;
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let grains = 0, near = 0, drift = 0;
        for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3]! < 60) continue;
            grains += 1;
            let off = 0;
            for (let c = 0; c < 3; c++) off = Math.max(off, Math.abs(data[i + c]! - expected[c]!));
            if (off <= 8) near += 1;
            drift = Math.max(drift, off);
        }
        return { grains: grains > 1000, near, drift: drift <= 8 };
    }, hex);
}

test('tone sets the grain colour', async ({ page }) => {
    await openHarness(page, null);
    const plain = await grainDrift(page, '#e2cd9f');
    expect(plain.grains).toBe(true);
    expect(plain.near).toBeGreaterThan(200);
    await page.evaluate(() => window.sandHarness!.unmount());
    await mountTone(page, 'main');
    const gold = await grainDrift(page, '#fec400');
    expect(gold.grains).toBe(true);
    expect(gold.near).toBeGreaterThan(200);
    expect((await grainDrift(page, '#e2cd9f')).near).toBeLessThan(gold.near);
    await page.evaluate(() => window.sandHarness!.unmount());
    await mountTone(page, 'training');
    const training = await grainDrift(page, '#8aa4c0');
    expect(training.grains).toBe(true);
    expect(training.near).toBeGreaterThan(200);
});

test('unmount removes the sand listeners', async ({ page }) => {
    const errors = watchErrors(page);
    await openHarness(page, 'side');
    expect(await page.evaluate(() => window.sandHarness!.listeners())).toEqual(['pointerdown', 'pointerleave', 'pointermove']);
    await page.mouse.move(400, 380, { steps: 5 });
    await page.evaluate(() => window.sandHarness!.unmount());
    expect(await page.evaluate(() => window.sandHarness!.listeners())).toEqual([]);
    expect(errors).toEqual([]);
});

test('the hero keeps one terrain from loading to loaded, and draws new terrain on each load', async ({ page }) => {
    let release = () => undefined as void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/campaigns`, async () => { await held; return HttpResponse.json([{ id: 'c1', name: 'Iron Wake', status: 0 }]); }), ...homeData()] });
    await page.clock.setFixedTime(homeNow);
    await page.goto('/home');
    await expect(page.getByTestId('hero').getByRole('status')).toHaveText('Loading operations');
    await expect(page.locator(hero)).toHaveAttribute('data-ready', '1');
    const loading = await page.locator(hero).elementHandle();
    await expect(page.getByTestId('countdown')).toHaveCount(0);
    release();
    await expect(page.getByTestId('countdown')).toBeVisible();
    await expect(page.locator(hero)).toHaveAttribute('data-ready', '1');
    await expect(page.locator(hero)).toHaveAttribute('data-tone', 'main');
    expect(await page.locator(hero).evaluate((canvas, earlier) => canvas === earlier, loading)).toBe(true);
    const alphas = () => page.locator(hero).evaluate((canvas: HTMLCanvasElement) => {
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let hash = 0;
        for (let i = 3; i < data.length; i += 4) hash = Math.imul(hash ^ data[i]!, 16777619);
        return hash;
    });
    const before = await alphas();
    await page.reload();
    await expect(page.locator(hero)).toHaveAttribute('data-ready', '1');
    expect(await alphas()).not.toBe(before);
});
