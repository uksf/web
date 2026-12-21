import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './mock-api';
import { mockProfile } from './profile/profile-mock';

type Overlap = { width: number; height: number; figure: number; home: number };

async function overlap(page: Page, selector: string, figureUrl: string): Promise<Overlap> {
    return page.locator(selector).evaluate(async (canvas: HTMLCanvasElement, figureUrl: string) => {
        const cell = 16;
        const cols = Math.ceil(canvas.width / cell);
        const rows = Math.ceil(canvas.height / cell);
        const grid = (points: number[], reach: number) => {
            const cells = new Set<number>();
            for (let i = 0; i < points.length; i += 5) {
                const cx = Math.floor(points[i]! / cell);
                const cy = Math.floor(points[i + 1]! / cell);
                for (let y = cy - reach; y <= cy + reach; y++) for (let x = cx - reach; x <= cx + reach; x++) if (x >= 0 && y >= 0 && x < cols && y < rows) cells.add(y * cols + x);
            }
            return cells;
        };
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        const painted = new Set<number>();
        for (let i = 3; i < data.length; i += 4) {
            if (data[i] === 0) continue;
            const at = (i - 3) / 4;
            painted.add(Math.floor(Math.floor(at / canvas.width) / cell) * cols + Math.floor((at % canvas.width) / cell));
        }
        const score = (points: number[]) => {
            const near = grid(points, 1);
            const exact = grid(points, 0);
            let inside = 0;
            for (const c of painted) if (near.has(c)) inside += 1;
            let covered = 0;
            for (const c of exact) if (painted.has(c)) covered += 1;
            return Math.min(inside / painted.size, covered / exact.size);
        };
        const figure = await (await fetch(figureUrl)).json() as { p: number[] };
        const fields = await (await fetch('/sand-field.json')).json() as { home: { p: number[] } };
        return { width: canvas.width, height: canvas.height, figure: score(figure.p), home: score(fields.home.p) };
    }, figureUrl);
}

for (const item of [
    { name: 'login', path: '/login', size: [640, 772] },
    { name: 'about', path: '/information/about', size: [1180, 420] },
    { name: 'profile', path: '/profile', size: [1268, 230] },
]) {
    test(`${item.name} paints its own figure, not the Home contour`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        if (item.name === 'profile') await mockProfile(page);
        else await mockApi(page, { role: item.name === 'login' ? 'guest' : 'member' });
        await page.goto(item.path);
        const selector = `canvas[data-sand="${item.name}"]`;
        await expect(page.locator(selector)).toHaveAttribute('data-ready', '1');
        const found = await overlap(page, selector, `/sand/${item.name}.json`);
        expect(found.figure, `${item.name} figure overlap ${found.figure}, home overlap ${found.home}`).toBeGreaterThan(0.8);
        expect(found.figure - found.home, `${item.name} figure overlap ${found.figure}, home overlap ${found.home}`).toBeGreaterThan(0.2);
        expect([found.width, found.height]).toEqual(item.size);
    });
}
