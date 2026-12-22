import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { allow, differingShare, startCapture, submitPin, type Box, type Sent } from './feedback-harness';
import { archivedFiles } from './ops-missions/fixtures';
import { opsData, opsHandlers } from './ops-missions/handlers';

const stored = 'C:/Users/Tim/.agent-scratch/feedback-shots/stored';
mkdirSync(stored, { recursive: true });

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

async function capture(page: Page, sent: unknown[]) {
    await startCapture(page);
    await submitPin(page);
    await expect(page.getByRole('status')).toHaveText('Queued for review');
    return (sent.at(-1) as Sent).screenshotBase64;
}

async function pageShot(page: Page) {
    return page.screenshot({ style: '.feedback-trigger { visibility: hidden }' });
}

async function compare(page: Page, sent: unknown[], name: string, box?: Box) {
    const before = await pageShot(page);
    writeFileSync(`${stored}/${name}-page.png`, before);
    const jpeg = await capture(page, sent);
    writeFileSync(`${stored}/${name}-stored.jpg`, Buffer.from(jpeg, 'base64'));
    const result = await differingShare(page, jpeg, `data:image/png;base64,${before.toString('base64')}`, box);
    const bytes = Buffer.from(jpeg, 'base64').length;
    console.log(`${name}: ${(result.share * 100).toFixed(3)}% differ, ${bytes} bytes, ${result.width}x${result.height}`);
    expect(bytes).toBeLessThanOrEqual(1_000_000);
    return result.share;
}

for (const [size, viewport] of Object.entries({ desktop, phone })) {
    test(`the stored image matches Home at ${size} width`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const sent = await allow(page);
        await page.goto('/home');
        await expect(page.getByTestId('feedback-trigger')).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(await compare(page, sent, `home-${size}`)).toBeLessThan(0.02);
    });

    test(`the stored image keeps the #main scroll position at ${size} width`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const sent = await allow(page, [], { role: 'admin', extra: opsHandlers(opsData({ archived: archivedFiles(120) })) });
        await page.goto('/operations/missions?view=archived');
        await expect(page.getByTestId('file-row').first()).toBeVisible();
        await expect(page.getByTestId('feedback-trigger')).toBeVisible();
        await page.locator('#main').evaluate(main => { main.scrollTop = 900; });
        await page.waitForLoadState('networkidle');
        expect(await page.locator('#main').evaluate(main => main.scrollTop)).toBe(900);
        expect(await compare(page, sent, `missions-scrolled-${size}`)).toBeLessThan(0.02);
    });
}

test('the stored image keeps photos and centred content on a scrolled page', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent = await allow(page);
    await page.goto('/information/about');
    await expect(page.getByTestId('feedback-trigger')).toBeVisible();
    await page.locator('#main').evaluate(main => { main.scrollTop = 300; });
    await page.waitForLoadState('networkidle');
    expect(await compare(page, sent, 'about-scrolled-desktop')).toBeLessThan(0.02);
});

test('an open menu stays in the stored image', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent = await allow(page);
    await page.goto('/home');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Profile menu' }).click();
    const box = await page.getByRole('menu').boundingBox();
    if (!box) throw new Error('menu has no box');
    await page.mouse.move(700, 5);
    expect(await compare(page, sent, 'menu-desktop', box)).toBeLessThan(0.02);
});

test('scrolled lists, typed text, placeholders and ticks are stored as the page shows them', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent = await allow(page);
    await page.goto('/home');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
        const host = document.createElement('div');
        host.id = 'probe';
        host.style.cssText = 'position:fixed;z-index:20;left:300px;top:200px;width:640px;height:400px;background:#222;color:#fff;display:flex;gap:12px;font:16px Archivo';
        const rows = Array.from({ length: 30 }, (_, i) => `<div style="flex:none;padding:6px;margin:4px;background:hsl(${i * 40} 60% 35%)">Row ${i}</div>`).join('');
        const head = '<b style="position:sticky;top:0;left:0;background:#000;flex:none">Pinned</b>';
        host.innerHTML = `<div class="scrolled" style="overflow:auto;width:120px">${head}${rows}<span style="position:absolute">x</span></div>
            <div class="scrolled" style="overflow:auto;width:140px;position:relative;display:flex;flex-direction:column;gap:5px">${head}${rows}<i style="position:absolute;top:210px;right:4px">deep</i></div>
            <div class="scrolled" style="overflow:auto;width:140px;height:60px;display:flex">${head}${rows}</div>
            <div class="scrolled" style="overflow:auto;width:60px;display:flex;flex-direction:column"><b style="margin:0 auto">Mid</b>${rows}</div>
            <div class="fields"><input id="typed"><input placeholder="Type a name"><textarea id="area">old</textarea><input type="checkbox" id="tick"></div>`;
        for (const input of host.querySelectorAll<HTMLElement>('.fields > *')) input.style.cssText = 'border:1px solid #888;background:#fff;resize:none;accent-color:#087';
        document.body.append(host);
        for (const list of host.querySelectorAll('.scrolled')) list.scrollTo(150, 150);
        const field = (id: string) => host.querySelector<HTMLInputElement>(`#${id}`)!;
        field('typed').value = 'typed text';
        field('area').value = 'new text';
        field('tick').checked = true;
    });
    expect(await compare(page, sent, 'probe-desktop', { x: 300, y: 200, width: 640, height: 400 })).toBeLessThan(0.02);
});

test('a secret value cannot be read from the stored image or changed in the page', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent = await allow(page);
    const images: string[] = [];
    const box = { x: 300, y: 200, width: 400, height: 120 };
    for (const secret of ['iiii', 'WWWWWWWWWWWW-long']) {
        await page.goto('/home');
        await page.waitForLoadState('networkidle');
        await page.evaluate(value => {
            const host = document.createElement('div');
            host.style.cssText = 'position:fixed;z-index:20;left:300px;top:200px;width:400px;height:120px;background:#fff';
            host.innerHTML = '<input type="password"><input name="resetCode"><textarea name="apiToken"></textarea>';
            document.body.append(host);
            for (const field of host.querySelectorAll<HTMLInputElement>('input, textarea')) field.value = value;
        }, secret);
        images.push(await capture(page, sent));
        expect(await page.locator('input[name="resetCode"]').inputValue()).toBe(secret);
        writeFileSync(`${stored}/secret-${images.length}-stored.jpg`, Buffer.from(images[images.length - 1], 'base64'));
    }
    const pixels = await page.evaluate(async ({ urls, area }) => Promise.all(urls.map(async url => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = area.width;
        canvas.height = area.height;
        canvas.getContext('2d')!.drawImage(image, -area.x, -area.y);
        return canvas.toDataURL();
    })), { urls: images.map(image => `data:image/jpeg;base64,${image}`), area: box });
    expect(pixels[0].length).toBeGreaterThan(1000);
    expect(pixels[1]).toBe(pixels[0]);
});

test('a page of noise is stored below 1 MB', async ({ page }) => {
    await page.setViewportSize(desktop);
    const sent = await allow(page);
    await page.goto('/home');
    await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        canvas.style.cssText = 'position:fixed;inset:0;z-index:20;pointer-events:none';
        const ctx = canvas.getContext('2d')!;
        const noise = ctx.createImageData(canvas.width, canvas.height);
        for (let i = 0; i < noise.data.length; i += 1) noise.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
        ctx.putImageData(noise, 0, 0);
        document.body.append(canvas);
    });
    const jpeg = Buffer.from(await capture(page, sent), 'base64');
    expect(jpeg.length).toBeGreaterThan(200_000);
    expect(jpeg.length).toBeLessThanOrEqual(1_000_000);
});

for (const failure of ['fails', 'hangs'] as const) {
    test(`an image that ${failure} keeps the comment and offers a retry`, async ({ page }) => {
        const sent = await allow(page);
        await page.goto('/home');
        await page.evaluate(mode => {
            const real = HTMLCanvasElement.prototype.toBlob;
            HTMLCanvasElement.prototype.toBlob = function (callback) {
                if (mode === 'fails') callback(null);
            };
            window.addEventListener('restore-encoder', () => { HTMLCanvasElement.prototype.toBlob = real; });
        }, failure);
        await startCapture(page);
        await submitPin(page);
        await expect(page.getByRole('alert')).toContainText('Could not queue this capture', { timeout: 20_000 });
        await expect(page.getByRole('textbox', { name: 'Comment 1 text' })).toHaveValue('Look here');
        expect(sent).toHaveLength(0);
        await page.evaluate(() => window.dispatchEvent(new Event('restore-encoder')));
        await page.getByRole('button', { name: 'Retry' }).click();
        await expect(page.getByRole('status')).toHaveText('Queued for review');
        expect(sent).toHaveLength(1);
    });
}
