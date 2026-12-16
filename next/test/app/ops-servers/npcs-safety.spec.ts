import { expect, test, type Page } from '@playwright/test';
import { delay, http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl, mockApi } from '../mock-api';
import { npcsHandlers, voiceFamilies } from './npcs-fixtures';
import type { Call } from './servers-fixtures';

async function openNpcs(page: Page, first: RequestHandler[], path = '/operations/npcs') {
    const calls: Call[] = [];
    await page.clock.setFixedTime(new Date('2026-12-12T20:00:00Z'));
    await mockApi(page, { role: 'admin', extra: [...first, ...npcsHandlers({}, calls)] });
    await page.goto(path);
    return calls;
}

test('a failed job poll keeps the generating moods and polling recovers', async ({ page }) => {
    test.setTimeout(45_000);
    const families = voiceFamilies();
    const dmitri = families[0];
    const finished = { ...dmitri.job!, moods: dmitri.job!.moods.map(task => task.status === 0 ? { ...task, status: 1 } : task) };
    const ready = ['angry', 'afraid'].map(mood => ({ ...dmitri.voices[0], id: `id-dmitri_${mood}`, voiceId: `dmitri_${mood}`, moodOf: 'dmitri' }));
    let polls = 0;
    let lists = 0;
    await openNpcs(page, [
        http.get(`${apiUrl}/npcvoices`, () => { lists += 1; return HttpResponse.json([...families.flatMap(item => item.voices), ...(lists >= 3 ? ready : [])]); }),
        http.get(`${apiUrl}/npcvoices/dmitri/job`, () => {
            polls += 1;
            if (polls === 2) return HttpResponse.json({ error: 'Timed out', statusCode: 500 }, { status: 500 });
            return HttpResponse.json(polls >= 3 ? finished : dmitri.job);
        })
    ]);
    const dmitriLink = page.getByTestId('voice-list').getByRole('link', { name: /Dmitri/ });
    await expect(dmitriLink).toContainText('1 ready1 failed2 generating1 missing');
    await expect.poll(() => polls, { timeout: 8000 }).toBe(2);
    await page.waitForTimeout(500);
    await expect(dmitriLink).toContainText('1 ready1 failed2 generating1 missing');
    await expect(dmitriLink).toContainText('3 ready1 failed1 missing', { timeout: 10_000 });
});

test('only the latest sample request plays and stale samples never start', async ({ page }) => {
    await page.addInitScript(() => {
        const record = window as unknown as { played: string[]; created: string[]; revoked: string[] };
        record.played = []; record.created = []; record.revoked = [];
        const create = URL.createObjectURL.bind(URL);
        const revoke = URL.revokeObjectURL.bind(URL);
        URL.createObjectURL = (blob: Blob | MediaSource) => { const url = create(blob); record.created.push(url); return url; };
        URL.revokeObjectURL = (url: string) => { record.revoked.push(url); revoke(url); };
        HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) { record.played.push(this.src); return Promise.resolve(); };
        HTMLMediaElement.prototype.pause = () => undefined;
    });
    const sample = () => new HttpResponse(new Uint8Array(44), { headers: { 'content-type': 'audio/wav' } });
    await openNpcs(page, [
        http.get(`${apiUrl}/npcvoices/id-hassan/sample`, async () => { await delay(1200); return sample(); }),
        http.get(`${apiUrl}/npcvoices/id-hassan_angry/sample`, async () => { await delay(1200); return sample(); }),
        http.get(`${apiUrl}/npcvoices/id-hassan_sad/sample`, async () => { await delay(1200); return sample(); })
    ], '/operations/npcs?voice=hassan');
    const detail = page.getByTestId('voice-detail');
    const state = () => page.evaluate(() => { const record = window as unknown as { played: string[]; created: string[]; revoked: string[] }; return { played: record.played.length, open: record.created.filter(url => !record.revoked.includes(url)).length }; });
    await detail.getByRole('button', { name: 'Play source sample' }).click();
    await detail.getByRole('button', { name: 'Play Neutral' }).click();
    await expect.poll(state).toEqual({ played: 1, open: 1 });
    await page.waitForTimeout(1500);
    expect(await state()).toEqual({ played: 1, open: 1 });
    await expect(detail.getByRole('button', { name: 'Stop Neutral' })).toBeVisible();
    await detail.getByRole('button', { name: 'Play Angry' }).click();
    await detail.getByRole('button', { name: 'Stop Angry' }).click();
    await page.waitForTimeout(1500);
    expect(await state()).toEqual({ played: 1, open: 0 });
    await detail.getByRole('button', { name: 'Play Sad' }).click();
    await page.getByTestId('voice-list').getByRole('link', { name: /Farid/ }).click();
    await expect(page.getByTestId('voice-detail')).toContainText('Farid');
    await page.waitForTimeout(1500);
    expect(await state()).toEqual({ played: 1, open: 0 });
    await page.getByTestId('voice-list').getByRole('link', { name: /Hassan/ }).click();
    await detail.getByRole('button', { name: 'Play source sample' }).click();
    await expect.poll(state).toEqual({ played: 2, open: 1 });
    await page.getByTestId('voice-list').getByRole('link', { name: 'Upload voice' }).click();
    await expect(page.getByRole('form', { name: 'Upload voice' })).toBeVisible();
    await expect.poll(state).toEqual({ played: 2, open: 0 });
    await page.getByRole('form', { name: 'Upload voice' }).getByRole('button', { name: 'Cancel' }).click();
    await expect(detail).toContainText('Hassan');
    await detail.getByRole('button', { name: 'Play source sample' }).click();
    await expect.poll(state).toEqual({ played: 3, open: 1 });
    await page.getByLabel('Filter voices').fill('farid');
    await expect(page.getByTestId('voice-detail')).toContainText('Farid');
    await expect.poll(state).toEqual({ played: 3, open: 0 });
    await page.getByLabel('Filter voices').fill('');
    await page.getByTestId('voice-list').getByRole('link', { name: /Hassan/ }).click();
    await detail.getByRole('button', { name: 'Play Sad' }).click();
    await page.getByRole('navigation', { name: 'Operations' }).getByRole('link', { name: 'AAR' }).click();
    await page.waitForTimeout(1500);
    expect(await state()).toEqual({ played: 3, open: 0 });
});

async function recordPlayback(page: Page) {
    await page.addInitScript(() => {
        const record = window as unknown as { played: string[]; paused: number };
        record.played = []; record.paused = 0;
        HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) { record.played.push(this.src); return Promise.resolve(); };
        HTMLMediaElement.prototype.pause = () => { record.paused += 1; };
    });
    return () => page.evaluate(() => { const record = window as unknown as { played: string[]; paused: number }; return { played: record.played.length, paused: record.paused }; });
}

function angryHandlers(sampleDelay: number): RequestHandler[] {
    const deleted: string[] = [];
    const voices = voiceFamilies().flatMap(item => item.voices);
    return [
        http.get(`${apiUrl}/npcvoices`, () => HttpResponse.json(voices.filter(voice => !deleted.includes(voice.id)))),
        http.delete(`${apiUrl}/npcvoices/:id`, ({ params }) => { deleted.push(String(params.id)); return HttpResponse.json(null); }),
        http.get(`${apiUrl}/npcvoices/id-hassan_angry/sample`, async () => { await delay(sampleDelay); return new HttpResponse(new Uint8Array(44), { headers: { 'content-type': 'audio/wav' } }); })
    ];
}

async function deleteAngry(page: Page) {
    const detail = page.getByTestId('voice-detail');
    await detail.getByRole('button', { name: 'Delete Angry' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete mood' }).click();
    await expect(detail.locator('.ml4 > div').nth(1)).toContainText('Missing');
}

test('a mood deleted while its sample loads never plays', async ({ page }) => {
    const playback = await recordPlayback(page);
    await openNpcs(page, angryHandlers(2500), '/operations/npcs?voice=hassan');
    await page.getByTestId('voice-detail').getByRole('button', { name: 'Play Angry' }).click();
    await deleteAngry(page);
    await page.waitForTimeout(3000);
    expect((await playback()).played).toBe(0);
});

test('a mood deleted while its sample plays stops playing', async ({ page }) => {
    const playback = await recordPlayback(page);
    await openNpcs(page, angryHandlers(0), '/operations/npcs?voice=hassan');
    await page.getByTestId('voice-detail').getByRole('button', { name: 'Play Angry' }).click();
    await expect.poll(playback).toEqual({ played: 1, paused: 0 });
    await deleteAngry(page);
    await expect.poll(playback).toEqual({ played: 1, paused: 1 });
});

test('a rejected base voice deletion keeps the voice selected and shows the API reason', async ({ page }) => {
    await openNpcs(page, [
        http.delete(`${apiUrl}/npcvoices/id-hassan`, () => HttpResponse.json({ error: 'Hassan is used by a scheduled mission', statusCode: 400 }, { status: 400 }))
    ], '/operations/npcs?voice=hassan');
    await page.getByTestId('voice-detail').getByRole('button', { name: 'Delete voice' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete voice' }).click();
    await expect(page.getByText('Hassan is used by a scheduled mission')).toBeVisible();
    await expect(page).toHaveURL(/voice=hassan/);
    await expect(page.getByTestId('voice-detail')).toContainText('Hassan');
});

test('a successful base voice deletion leaves the voice', async ({ page }) => {
    const calls = await openNpcs(page, [], '/operations/npcs?voice=hassan');
    await page.getByTestId('voice-detail').getByRole('button', { name: 'Delete voice' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete voice' }).click();
    await expect.poll(() => calls.map(call => `${call.method} ${call.path}`)).toEqual(['DELETE /npcvoices/id-hassan']);
    await expect(page).not.toHaveURL(/voice=hassan/);
});
