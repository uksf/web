import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl, mockApi } from './mock-api';

const shots = 'C:/Users/Tim/.agent-scratch/feedback-shots';
mkdirSync(shots, { recursive: true });

async function allow(page: Page, posts: Array<{ status: number; body: unknown }> = []) {
    let index = 0;
    const sent: unknown[] = [];
    await mockApi(page, {
        role: 'member',
        extra: [
            http.get(`${apiUrl}/feedback-captures/allowed`, () => HttpResponse.json({ allowed: true })),
            http.post(`${apiUrl}/feedback-captures`, async ({ request }) => {
                sent.push(await request.json());
                const next = posts[Math.min(index, posts.length - 1)] ?? { status: 200, body: { id: 'cap-1' } };
                index += 1;
                return HttpResponse.json(next.body, { status: next.status });
            })
        ]
    });
    return sent;
}

async function openCapture(page: Page) {
    await page.goto('/home');
    await page.getByTestId('feedback-trigger').getByRole('button', { name: 'Feedback' }).click();
    await expect(page.getByRole('dialog', { name: 'Feedback capture' })).toBeVisible();
    await expect(page.getByTestId('feedback-panel')).toHaveAttribute('data-ready', 'yes');
}

test('the trigger is hidden unless the API allows capture', async ({ page }) => {
    await mockApi(page, { role: 'guest' });
    await page.goto('/home');
    await expect(page.getByRole('button', { name: 'Feedback' })).toHaveCount(0);
    await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect(page.getByTestId('shell')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Feedback' })).toHaveCount(0);
});

test('an allowed account sees the trigger and a frozen page', async ({ page }) => {
    await allow(page);
    await page.goto('/home');
    const trigger = page.getByTestId('feedback-trigger');
    await expect(trigger).toBeVisible();
    await page.screenshot({ path: `${shots}/trigger.png` });
    await trigger.getByRole('button', { name: 'Feedback' }).click();
    await expect(page.getByTestId('shell')).toHaveAttribute('inert', '');
    await expect(page.getByRole('dialog', { name: 'Feedback capture' })).toBeVisible();
    await page.evaluate(() => {
        const seen = window as Window & { feedbackKeys?: string[] };
        seen.feedbackKeys = [];
        document.addEventListener('keydown', event => seen.feedbackKeys?.push(event.key));
    });
    await page.keyboard.press('KeyH');
    expect(await page.evaluate(() => (window as Window & { feedbackKeys?: string[] }).feedbackKeys ?? [])).toEqual([]);
    await page.getByRole('link', { name: 'Units' }).click({ timeout: 1000 }).catch(() => undefined);
    await expect(page).toHaveURL(/\/home$/);
});

test('an element pin stores the locator and a drawn area stores both boxes', async ({ page }) => {
    const sent = await allow(page);
    await page.goto('/home?token=secret-value&tab=kept');
    await page.evaluate(() => {
        const input = document.createElement('input');
        input.type = 'password';
        input.value = 'super-secret-password';
        input.setAttribute('data-testid', 'secret-field');
        document.querySelector('#main')?.append(input);
    });
    await openCapture(page);
    const home = page.getByTestId('side-nav').getByRole('link', { name: 'Home' });
    const box = await home.boundingBox();
    if (!box) throw new Error('Home link has no box');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByTestId('feedback-outline')).toBeVisible();
    await page.screenshot({ path: `${shots}/select-element.png` });
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.getByRole('textbox', { name: 'Comment 1 text' }).fill('Make this easier to find');
    await page.getByRole('button', { name: 'Draw area' }).click();
    await page.mouse.move(480, 320);
    await page.mouse.down();
    await page.mouse.move(680, 430);
    await expect(page.getByTestId('feedback-area')).toBeVisible();
    await page.screenshot({ path: `${shots}/draw-area.png` });
    await page.mouse.up();
    await page.getByRole('textbox', { name: 'Comment 2 text' }).fill('This area needs space');
    await page.screenshot({ path: `${shots}/pins.png` });
    await page.getByRole('button', { name: 'Submit feedback' }).click();
    await expect(page.getByRole('status')).toHaveText('Queued for review');
    await page.screenshot({ path: `${shots}/queued.png` });
    const body = sent[0] as { route: string; pins: Array<{ kind: string; locator: { role: string; cssPath: string; text: string } | null; viewportBox: { width: number }; pageBox: { y: number } }>; contentType: string; screenshotBase64: string; appVersion: string; consoleErrors: string[] };
    expect(body.route).not.toContain('secret-value');
    expect(JSON.stringify(body)).not.toContain('super-secret-password');
    expect(body.appVersion).toBe('12');
    expect(body.contentType).toBe('image/jpeg');
    expect(Buffer.from(body.screenshotBase64, 'base64')[0]).toBe(0xff);
    expect(body.pins[0].kind).toBe('element');
    expect(body.pins[0].locator?.cssPath).toContain('data-testid');
    expect(body.pins[1].kind).toBe('area');
    expect(body.pins[1].locator).toBeNull();
    expect(body.pins[1].viewportBox.width).toBeGreaterThan(8);
    expect(body.pins[1].pageBox.y).toBeGreaterThan(0);
});

test('escape and tab stay in the overlay and return focus to the trigger', async ({ page }) => {
    await allow(page);
    await openCapture(page);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Select element' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('feedback-trigger').getByRole('button')).toBeFocused();
});

test('a failed submit keeps the comment and retry queues it', async ({ page }) => {
    const sent = await allow(page, [{ status: 500, body: { error: 'screenshot is required', statusCode: 500 } }, { status: 200, body: { id: 'cap-1' } }]);
    await openCapture(page);
    const home = page.getByTestId('side-nav').getByRole('link', { name: 'Home' });
    const box = await home.boundingBox();
    if (!box) throw new Error('Home link has no box');
    await page.mouse.click(box.x + 8, box.y + 8);
    const comment = page.getByRole('textbox', { name: 'Comment 1 text' });
    await comment.fill('Keep this comment');
    await page.getByRole('button', { name: 'Submit feedback' }).click();
    await expect(page.getByRole('alert')).toContainText('Could not queue this capture');
    await expect(comment).toHaveValue('Keep this comment');
    await page.screenshot({ path: `${shots}/retry.png` });
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('status')).toHaveText('Queued for review');
    expect(sent).toHaveLength(2);
    expect((sent[1] as { pins: Array<{ comment: string }> }).pins[0].comment).toBe('Keep this comment');
});

test('the panel fits a phone width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await allow(page);
    await openCapture(page);
    const panel = await page.getByTestId('feedback-panel').boundingBox();
    if (!panel) throw new Error('panel has no box');
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(390);
    await expect(page.getByRole('button', { name: 'Submit feedback' })).toBeVisible();
    await page.screenshot({ path: `${shots}/phone.png` });
});
