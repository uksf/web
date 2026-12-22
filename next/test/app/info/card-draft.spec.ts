import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { infoState, mockInfo } from './info-mock';

type Reply = 'same' | 'shifted' | 'fail' | 'held';

async function openOlderDraft(page: Page, replies: Reply[], extra: Parameters<typeof mockInfo>[3] = []) {
    const state = infoState();
    const done = state.board.columns[4];
    done.totalCards = done.cards.length + 1;
    const older = { ...done.cards[0], id: 'c21', title: 'Done card twenty one' };
    const newer = { ...done.cards[0], id: 'c22', title: 'Done card twenty two' };
    let calls = 0;
    let release = () => undefined as void;
    const { hubs } = await mockInfo(page, 'member', state, [...extra, http.get(`${apiUrl}/boards/unit-tasks/done`, async () => {
        const reply = calls++ === 0 ? 'same' : replies.shift() ?? 'same';
        if (reply === 'fail') return HttpResponse.json({ error: 'Done cards did not load', statusCode: 500 }, { status: 500 });
        if (reply === 'held') await new Promise<void>(resolve => { release = resolve; });
        if (reply === 'shifted') {
            done.totalCards = done.cards.length + 2;
            return HttpResponse.json([newer]);
        }
        return HttpResponse.json([older]);
    })]);
    await page.goto('/information/boards/unit-tasks?card=c21');
    const title = page.getByRole('dialog', { name: 'Card details' }).getByLabel('Card title');
    await expect(title).toHaveValue('Done card twenty one');
    await title.fill('Unsaved draft title');
    await expect.poll(() => hubs.connected('board')).toBe(true);
    const refresh = async () => {
        const response = page.waitForResponse(response => response.url().includes('/boards/unit-tasks/done'));
        hubs.send('board', 'ReceiveBoardUpdated', { boardId: 'unit-tasks' });
        return response;
    };
    const refreshBoard = async (status: number) => {
        state.boardStatus = status;
        const response = page.waitForResponse(response => response.url().endsWith('/boards/unit-tasks') && response.status() === status);
        hubs.send('board', 'ReceiveBoardUpdated', { boardId: 'unit-tasks' });
        await response;
    };
    return { title, refresh, refreshBoard, release: () => release() };
}

test('a board refresh failure preserves the draft through recovery but losing access closes it', async ({ page }) => {
    const { title, refreshBoard } = await openOlderDraft(page, []);
    await refreshBoard(500);
    await expect(page.getByText('Board refresh failed')).toBeVisible();
    await expect(title).toHaveValue('Unsaved draft title');
    await refreshBoard(200);
    await expect(page.getByText('Board refresh failed')).toHaveCount(0);
    await expect(title).toHaveValue('Unsaved draft title');
    await refreshBoard(403);
    await expect(page.getByText("You don't have access to this board")).toBeVisible();
    await expect(title).toHaveCount(0);
});

test('an unsaved older Done title survives a shifted page boundary', async ({ page }) => {
    const { title, refresh } = await openOlderDraft(page, ['shifted']);
    await refresh();
    await expect(page.locator('[data-card="c22"]')).toBeVisible();
    await expect(page.locator('[data-card="c21"]')).toHaveCount(0);
    await expect(title).toHaveValue('Unsaved draft title');
});

test('an unsaved older Done title survives a failed refresh', async ({ page }) => {
    const { title, refresh } = await openOlderDraft(page, ['fail']);
    await refresh();
    await expect(page.getByRole('button', { name: 'Done cards did not load. Retry' })).toBeVisible();
    await expect(title).toHaveValue('Unsaved draft title');
});

test('an unsaved older Done title survives a delayed refresh after it completes', async ({ page }) => {
    const { title, refresh, release } = await openOlderDraft(page, ['held']);
    const response = refresh();
    await expect(title).toHaveValue('Unsaved draft title');
    await expect.poll(async () => { release(); return Promise.race([response.then(() => true), new Promise(resolve => setTimeout(() => resolve(false), 100))]); }).toBe(true);
    await expect(page.locator('[data-card="c21"]')).toContainText('Done card twenty one');
    await expect(title).toHaveValue('Unsaved draft title');
});

test('saving a card that was deleted closes it with a deleted message', async ({ page }) => {
    const missing = http.put(`${apiUrl}/boards/unit-tasks/cards/c21`, () => HttpResponse.json({ error: 'Card not found', statusCode: 404 }, { status: 404 }));
    const { title } = await openOlderDraft(page, [], [missing]);
    await page.getByRole('dialog', { name: 'Card details' }).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('This card was deleted')).toBeVisible();
    await expect(title).toHaveCount(0);
});
