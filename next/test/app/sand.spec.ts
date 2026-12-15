import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './mock-api';
import { homeData } from './home/home-fixtures';

type Harness = { listeners: () => string[]; unmount: () => void };
type SandWindow = Window & { sandBase?: Record<string, Uint8ClampedArray>; sandHarness?: Harness; frameWork?: number[] };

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
    await page.goto('/home');
    await expect(page.locator(hero)).toBeVisible();
    await page.mouse.move(1430, 995);
    await page.evaluate(() => document.querySelector('[data-px-host]')!.dispatchEvent(new PointerEvent('pointerleave')));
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

async function leave(page: Page) {
    await page.evaluate(() => document.querySelector('[data-px-host]')!.dispatchEvent(new PointerEvent('pointerleave')));
}

test('hero sand swirls under the pointer and keeps frames under 20 ms', async ({ page }) => {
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
    expect(await changedPixels(page, hero)).toBeGreaterThan(500);
    const work = (await page.evaluate(() => (window as SandWindow).frameWork!)).sort((a, b) => a - b);
    expect(work.length).toBeGreaterThan(60);
    expect(work[Math.floor(work.length * 0.95)]).toBeLessThan(20);
    expect(errors).toEqual([]);
});

test('after the pointer leaves, hero and page dust return to the exact pixels and the frame loop stops', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await page.addInitScript(() => {
        const calls = { count: 0 };
        (window as SandWindow & { frameCalls?: typeof calls }).frameCalls = calls;
        const request = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = callback => { calls.count += 1; return request(callback); };
    });
    await openHome(page, 'no-preference');
    await keepBase(page, hero);
    await keepBase(page, pageDust);
    await sweep(page, hero, 1500);
    expect(await changedPixels(page, hero)).toBeGreaterThan(0);
    expect(await changedPixels(page, pageDust)).toBeGreaterThan(0);
    await leave(page);
    await page.waitForTimeout(6000);
    expect(await changedPixels(page, hero)).toBe(0);
    expect(await changedPixels(page, pageDust)).toBe(0);
    const frames = () => page.evaluate(() => (window as SandWindow & { frameCalls?: { count: number } }).frameCalls!.count);
    const settled = await frames();
    await page.waitForTimeout(500);
    expect(await frames()).toBe(settled);
    expect(await page.locator(hero).getAttribute('data-vortices')).toBe('0');
    expect(errors).toEqual([]);
});

test('a pointer sweep across the hero never keeps more than 3 vortices alive', async ({ page }) => {
    test.setTimeout(60_000);
    await openHome(page, 'no-preference');
    await page.evaluate(selector => {
        const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
        const seen: number[] = ((window as SandWindow & { vortexCounts?: number[] }).vortexCounts = []);
        new MutationObserver(() => seen.push(Number(canvas.dataset.vortices))).observe(canvas, { attributes: true, attributeFilter: ['data-vortices'] });
    }, hero);
    const box = (await page.locator(hero).boundingBox())!;
    for (let pass = 0; pass < 6; pass += 1) {
        await page.mouse.move(box.x + 20, box.y + box.height * (0.2 + pass * 0.12), { steps: 3 });
        await page.mouse.move(box.x + box.width - 20, box.y + box.height * (0.3 + pass * 0.1), { steps: 12 });
    }
    const seen = await page.evaluate(() => (window as SandWindow & { vortexCounts?: number[] }).vortexCounts!);
    expect(Math.max(...seen)).toBe(3);
    expect(seen.filter(count => count > 3)).toEqual([]);
});

test('nothing moves under reduced motion', async ({ page }) => {
    const errors = watchErrors(page);
    await openHome(page, 'reduce');
    await keepBase(page, hero);
    await keepBase(page, pageDust);
    await sweep(page, hero, 2000);
    expect(await changedPixels(page, hero)).toBe(0);
    expect(await changedPixels(page, pageDust)).toBe(0);
    expect(errors).toEqual([]);
});

async function openHarness(page: Page, tone: string | null, noAo: boolean) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await mockApi(page, { role: 'guest' });
    await page.goto('/login');
    await page.evaluate(async ({ tone, noAo }) => {
        const harness = await import('/test/app/sand-harness.tsx' as string);
        (window as SandWindow).sandHarness = harness.mountSand(tone, noAo);
    }, { tone, noAo });
}

function grainDrift(page: Page, hex: string) {
    return page.evaluate(hex => {
        const expected = [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16));
        const canvas = document.querySelector<HTMLCanvasElement>('.harness-sand')!;
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let grains = 0, drift = 0;
        for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3]! < 60) continue;
            grains += 1;
            for (let c = 0; c < 3; c++) drift = Math.max(drift, Math.abs(data[i + c]! - expected[c]!));
        }
        return { grains: grains > 1000, drift: drift <= 8 };
    }, hex);
}

test('tone sets the grain colour, and the no-AO hero draws the contour in the op tone', async ({ page }) => {
    await openHarness(page, null, false);
    expect(await grainDrift(page, '#e2cd9f')).toEqual({ grains: true, drift: true });
    await page.evaluate(() => (window as SandWindow).sandHarness!.unmount());
    await page.evaluate(async () => {
        const harness = await import('/test/app/sand-harness.tsx' as string);
        (window as SandWindow).sandHarness = harness.mountSand('main', false);
    });
    expect(await grainDrift(page, '#fec400')).toEqual({ grains: true, drift: true });
    expect(await grainDrift(page, '#e2cd9f')).toEqual({ grains: true, drift: false });
    await page.evaluate(() => (window as SandWindow).sandHarness!.unmount());
    await page.evaluate(async () => {
        const harness = await import('/test/app/sand-harness.tsx' as string);
        (window as SandWindow).sandHarness = harness.mountSand('training', true);
    });
    expect(await grainDrift(page, '#8aa4c0')).toEqual({ grains: true, drift: true });
});

test('unmount removes the sand listeners', async ({ page }) => {
    const errors = watchErrors(page);
    await openHarness(page, 'side', false);
    expect(await page.evaluate(() => (window as SandWindow).sandHarness!.listeners())).toEqual(['pointerdown', 'pointerleave', 'pointermove']);
    await page.mouse.move(400, 380, { steps: 5 });
    await page.evaluate(() => (window as SandWindow).sandHarness!.unmount());
    expect(await page.evaluate(() => (window as SandWindow).sandHarness!.listeners())).toEqual([]);
    expect(errors).toEqual([]);
});
