import { writeFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi, type MockOptions } from './mock-api';

export type SentLocator = { role: string | null; name: string | null; cssPath: string; text: string };
export type SentPin = { n: number; comment: string; locator: SentLocator | null };
export type Sent = { screenshotBase64: string; route: string; viewport: { width: number; height: number; devicePixelRatio: number }; pins: SentPin[]; apiErrors: Array<{ path: string; status: number }>; consoleErrors: string[] };

type Post = { status: number; body: unknown };

export function feedbackHandlers(sent: unknown[], posts: Post[] = []) {
    return [
        http.get(`${apiUrl}/feedback-captures/allowed`, () => HttpResponse.json({ allowed: true })),
        http.post(`${apiUrl}/feedback-captures`, async ({ request }) => {
            const next = posts[Math.min(sent.length, posts.length - 1)] ?? { status: 200, body: { id: 'cap-1' } };
            sent.push(await request.json());
            return HttpResponse.json(next.body, { status: next.status });
        })
    ];
}

export async function allow(page: Page, posts: Post[] = [], options: MockOptions = { role: 'member' }) {
    await page.clock.setFixedTime(new Date('2026-12-07T19:30:12Z'));
    const sent: unknown[] = [];
    await mockApi(page, { ...options, extra: [...(options.extra ?? []), ...feedbackHandlers(sent, posts)] });
    return sent;
}

export async function startCapture(page: Page) {
    await page.getByTestId('feedback-trigger').getByRole('button', { name: 'Feedback' }).click();
    await expect(page.getByRole('dialog', { name: 'Feedback capture' })).toBeVisible();
    await expect(page.getByTestId('feedback-panel')).toHaveAttribute('data-ready', 'yes');
}

export async function pin(page: Page, x: number, y: number, n = 1) {
    await page.mouse.click(x, y);
    await page.getByRole('textbox', { name: `Comment ${n} text` }).fill('Look here');
}

export async function submit(page: Page) {
    await page.getByRole('button', { name: 'Submit feedback' }).click();
    await expect(page.getByRole('status')).toHaveText('Queued for review');
}

export async function submitPin(page: Page) {
    await page.mouse.click(40, 160);
    await page.getByRole('textbox', { name: 'Comment 1 text' }).fill('Look here');
    await page.getByRole('button', { name: 'Submit feedback' }).click();
}

export type Box = { x: number; y: number; width: number; height: number };

export async function storedPixels(page: Page, jpegBase64: string, box: Box): Promise<string> {
    return page.evaluate(async ({ url, area }) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = area.width;
        canvas.height = area.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no canvas context for the stored image');
        ctx.drawImage(image, -area.x, -area.y);
        return canvas.toDataURL();
    }, { url: `data:image/jpeg;base64,${jpegBase64}`, area: box });
}

export async function differingShare(page: Page, jpegBase64: string, other: string, box?: Box): Promise<{ share: number; width: number; height: number }> {
    const blank = await page.context().newPage();
    const result = await blank.evaluate(async ({ first, second, area }) => {
        const pixels = async (url: string) => {
            const image = new Image();
            image.src = url;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('no canvas context');
            ctx.drawImage(image, 0, 0);
            const part = area ?? { x: 0, y: 0, width: canvas.width, height: canvas.height };
            return { width: canvas.width, height: canvas.height, data: ctx.getImageData(part.x, part.y, part.width, part.height).data };
        };
        const a = await pixels(first);
        const b = await pixels(second);
        if (a.width !== b.width || a.height !== b.height) throw new Error(`sizes differ: ${a.width}x${a.height} and ${b.width}x${b.height}`);
        let differing = 0;
        for (let i = 0; i < a.data.length; i += 4) {
            if (Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])) > 32) differing += 1;
        }
        return { share: differing / (a.data.length / 4), width: a.width, height: a.height };
    }, { first: `data:image/jpeg;base64,${jpegBase64}`, second: other, area: box });
    await blank.close();
    return result;
}

const shortAndLong = ['zq-iiii', 'zq-WWWWWWWWWWWW-long'];

export async function expectHidden(page: Page, sent: unknown[], target: Locator, show: (secret: string) => Promise<void>, secrets = shortAndLong) {
    const images: string[] = [];
    for (const secret of secrets) {
        await show(secret);
        const box = await target.boundingBox();
        if (!box) throw new Error(`${target} has no box`);
        await startCapture(page);
        await pin(page, box.x + 4, box.y + Math.min(box.height / 2, 9));
        await submit(page);
        await expect(page.locator('.feedback-layer')).toHaveCount(0);
        const body = sent.at(-1) as Sent;
        writeFileSync(test.info().outputPath(`stored-${images.length}.jpg`), Buffer.from(body.screenshotBase64, 'base64'));
        const details = JSON.stringify({ ...body, screenshotBase64: '' });
        const found = [secret, ...secret.split(/\s+/)].filter(part => part.length > 6 && details.includes(part));
        expect.soft(found, `${target}: the stored details contain the secret value`).toEqual([]);
        images.push(body.screenshotBase64);
    }
    expect(images[1] === images[0], `${target}: the stored pixels change with the secret value`).toBe(true);
}

export const recording = (page: Page) => page.waitForFunction(() => String(console.error).includes('consoleErrors'));
