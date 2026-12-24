import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { infoState, mockInfo } from './info-mock';

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('an older done card opens from the url and stays open after refresh', async ({ page }) => {
    const state = infoState();
    const done = state.board.columns[4];
    done.totalCards = 21;
    state.moreDone = [{ ...done.cards[0], id: 'c21', title: 'Done card twenty one' }];
    const { hubs, sent } = await mockInfo(page, 'member', state);
    await page.goto('/information/boards/unit-tasks?card=c21');
    const dialog = page.getByRole('dialog', { name: 'Card details' });
    await expect(dialog.getByLabel('Card title')).toHaveValue('Done card twenty one');
    await expect.poll(() => hubs.connected('board')).toBe(true);
    const before = sent.filter(call => call.method === 'GET' && call.path === '/boards/unit-tasks').length;
    hubs.send('board', 'ReceiveBoardUpdated', { boardId: 'unit-tasks' });
    await expect.poll(() => sent.filter(call => call.method === 'GET' && call.path === '/boards/unit-tasks').length).toBeGreaterThan(before);
    await expect(dialog.getByLabel('Card title')).toHaveValue('Done card twenty one');
});

test('load more then a refresh keeps the older card dialog', async ({ page }) => {
    const state = infoState();
    const done = state.board.columns[4];
    done.totalCards = 21;
    state.moreDone = [{ ...done.cards[0], id: 'c21', title: 'Done card twenty one' }];
    const { hubs, sent } = await mockInfo(page, 'member', state);
    await page.goto('/information/boards/unit-tasks');
    await column(page, 'Done').getByRole('button', { name: 'Load more' }).click();
    await column(page, 'Done').locator('[data-card="c21"]').click();
    const dialog = page.getByRole('dialog', { name: 'Card details' });
    await expect(dialog.getByLabel('Card title')).toHaveValue('Done card twenty one');
    await expect.poll(() => hubs.connected('board')).toBe(true);
    const before = sent.filter(call => call.method === 'GET' && call.path === '/boards/unit-tasks').length;
    hubs.send('board', 'ReceiveBoardUpdated', { boardId: 'unit-tasks' });
    await expect.poll(() => sent.filter(call => call.method === 'GET' && call.path === '/boards/unit-tasks').length).toBeGreaterThan(before);
    await expect(dialog.getByLabel('Card title')).toHaveValue('Done card twenty one');
});

test('editing and deleting an older Done card refreshes its loaded page', async ({ page }) => {
    const state = infoState();
    const done = state.board.columns[4];
    done.totalCards = done.cards.length + 1;
    state.moreDone = [{ ...done.cards[0], id: 'c21', title: 'Older card' }];
    await mockInfo(page, 'member', state, [
        http.put(`${apiUrl}/boards/unit-tasks/cards/c21`, async ({ request }) => {
            const body = await request.json() as { title: string };
            state.moreDone[0] = { ...state.moreDone[0], title: body.title };
            return new HttpResponse(null, { status: 200 });
        }),
        http.delete(`${apiUrl}/boards/unit-tasks/cards/c21`, () => {
            state.moreDone = [];
            done.totalCards--;
            return new HttpResponse(null, { status: 200 });
        })
    ]);
    await page.goto('/information/boards/unit-tasks');
    await column(page, 'Done').getByRole('button', { name: 'Load more' }).click();
    await page.locator('[data-card="c21"]').click();
    const dialog = page.getByRole('dialog', { name: 'Card details' });
    await dialog.getByLabel('Card title').fill('Updated older card');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('[data-card="c21"]')).toContainText('Updated older card');
    await page.locator('[data-card="c21"]').click();
    await page.getByRole('dialog', { name: 'Card details' }).getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('dialog', { name: /^Delete the card / }).getByRole('button', { name: 'Delete card' }).click();
    await expect(page.locator('[data-card="c21"]')).toHaveCount(0);
});

test('a pending Done page cannot leak into a different board', async ({ page }) => {
    const state = infoState();
    const done = state.board.columns[4];
    done.totalCards = done.cards.length + 1;
    let release = () => undefined as void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await mockInfo(page, 'member', state, [http.get(`${apiUrl}/boards/unit-tasks/done`, async () => {
        await held;
        return HttpResponse.json([{ ...done.cards[0], id: 'c21', title: 'Other board only' }]);
    })]);
    await page.goto('/information/boards/unit-tasks');
    await column(page, 'Done').getByRole('button', { name: 'Load more' }).click();
    let reloaded = false;
    page.on('load', () => { reloaded = true; });
    await page.evaluate(() => {
        const state = window.history.state;
        window.history.pushState(state, '', '/information/boards/board-1');
        window.dispatchEvent(new PopStateEvent('popstate', { state }));
    });
    await expect(page.getByRole('heading', { name: 'Website roadmap' })).toBeVisible();
    expect(reloaded).toBe(false);
    const response = page.waitForResponse(response => response.url().includes('/boards/unit-tasks/done'));
    release();
    await response;
    await expect(page.locator('[data-card="c21"]')).toHaveCount(0);
});

test('an unsaved older Done title survives a delayed refresh', async ({ page }) => {
    const state = infoState();
    const done = state.board.columns[4];
    done.totalCards = 21;
    const older = { ...done.cards[0], id: 'c21', title: 'Done card twenty one' };
    state.moreDone = [older];
    let calls = 0;
    let release = () => undefined as void;
    const { hubs } = await mockInfo(page, 'member', state, [http.get(`${apiUrl}/boards/unit-tasks/done`, async () => {
        calls++;
        if (calls > 1) await new Promise<void>(resolve => { release = resolve; });
        return HttpResponse.json([older]);
    })]);
    await page.goto('/information/boards/unit-tasks?card=c21');
    const title = page.getByRole('dialog', { name: 'Card details' }).getByLabel('Card title');
    await expect(title).toHaveValue('Done card twenty one');
    await title.fill('Unsaved draft title');
    await expect(title).toHaveValue('Unsaved draft title');
    await expect.poll(() => hubs.connected('board')).toBe(true);
    hubs.send('board', 'ReceiveBoardUpdated', { boardId: 'unit-tasks' });
    await expect.poll(() => calls).toBeGreaterThan(1);
    await expect(title).toHaveValue('Unsaved draft title');
    release();
    await expect(title).toHaveValue('Unsaved draft title');
    await expect(page.locator('[data-card="c21"]')).toContainText('Done card twenty one');
});

test('load more sends one request while pending and retries after failure', async ({ page }) => {
    const state = infoState();
    state.board.columns[4].totalCards = 6;
    let release!: (result: 'fail' | 'ok') => void;
    let held = false;
    const archived = { ...state.board.columns[4].cards[0], id: 'c11', title: 'Archive old orbat' };
    const extra = [http.get(`${apiUrl}/boards/unit-tasks/done`, async () => {
        if (!held) {
            held = true;
            const result = await new Promise<'fail' | 'ok'>(resolve => { release = resolve; });
            if (result === 'fail') return HttpResponse.json({ error: 'Done cards did not load', statusCode: 500 }, { status: 500 });
        }
        return HttpResponse.json([archived]);
    })];
    const doneRequests: string[] = [];
    page.on('request', request => { if (request.url().includes('/boards/unit-tasks/done')) doneRequests.push(request.url()); });
    await mockInfo(page, 'member', state, extra);
    await page.goto('/information/boards/unit-tasks');
    const more = column(page, 'Done').getByRole('button', { name: 'Load more' });
    await more.click();
    await more.click();
    await expect.poll(() => doneRequests.length).toBe(1);
    release('fail');
    const retry = column(page, 'Done').getByRole('button', { name: 'Done cards did not load. Retry' });
    await expect(retry).toBeVisible();
    await expect(column(page, 'Done')).not.toContainText('Archive old orbat');
    await retry.click();
    await expect(column(page, 'Done')).toContainText('Archive old orbat');
    expect(doneRequests).toHaveLength(2);
});

test('failed comment creation and retrieval offer retry instead of loading or empty', async ({ page }) => {
    const state = infoState();
    state.board.columns[0].cards[0].commentThreadId = null;
    let createFails = true;
    let readFails = true;
    const extra = [
        http.post(`${apiUrl}/boards/unit-tasks/cards/c1/commentthread`, () => createFails
            ? HttpResponse.json({ error: 'Thread was not created', statusCode: 500 }, { status: 500 })
            : new HttpResponse('thread-c1', { status: 200, headers: { 'content-type': 'text/plain' } })),
        http.get(`${apiUrl}/commentthread/thread-c4`, () => readFails
            ? HttpResponse.json({ error: 'Comments did not load', statusCode: 500 }, { status: 500 })
            : HttpResponse.json({ comments: state.comments['thread-c4'] }))
    ];
    await mockInfo(page, 'member', state, extra);
    await page.goto('/information/boards/unit-tasks?card=c1');
    const dialog = page.getByRole('dialog', { name: 'Card details' });
    await expect(dialog.getByRole('alert')).toContainText('Comments did not load');
    await expect(dialog.getByText('Loading comments')).toHaveCount(0);
    await expect(dialog.getByText('No comments yet')).toHaveCount(0);
    createFails = false;
    await dialog.getByRole('button', { name: 'Retry' }).click();
    await expect(dialog.getByText('No comments yet')).toBeVisible();

    await page.goto('/information/boards/unit-tasks?card=c4');
    const again = page.getByRole('dialog', { name: 'Card details' });
    await expect(again.getByRole('alert')).toContainText('Comments did not load');
    await expect(again.getByText('No comments yet')).toHaveCount(0);
    await expect(again.getByText('Loading comments')).toHaveCount(0);
    readFails = false;
    await again.getByRole('button', { name: 'Retry' }).click();
    await expect(again).toContainText('First session booked for Thursday.');
});

test('dropping on a phone column tab appends after that column cards', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const state = infoState();
    const review = state.board.columns[3];
    review.cards.push(
        { ...review.cards[0], id: 'c12', title: 'Second review card' },
        { ...review.cards[0], id: 'c13', title: 'Third review card' }
    );
    review.totalCards = 50;
    const { sent } = await mockInfo(page, 'member', state);
    await page.goto('/information/boards/unit-tasks');
    const card = page.locator('[data-card="c1"]');
    const reviewTab = page.getByRole('tab', { name: /Review/ });
    await expect(card).toBeVisible();
    const from = await card.boundingBox();
    if (!from) throw new Error('phone drag layout missing');
    await reviewTab.scrollIntoViewIfNeeded();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2 + 40, from.y + from.height / 2, { steps: 6 });
    const tab = await reviewTab.boundingBox();
    if (!tab) throw new Error('review tab missing');
    await page.mouse.move(tab.x + tab.width / 2, tab.y + tab.height / 2, { steps: 12 });
    await expect(reviewTab).toHaveClass(/over/);
    await page.mouse.up();
    await expect.poll(() => sent.find(call => call.path === '/boards/unit-tasks/cards/c1/move')?.body).toEqual({ targetColumn: 3, targetIndex: 50 });
});

test('a formatted description renders the advertised markdown', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks?card=c4');
    const dialog = page.getByRole('dialog', { name: 'Card details' });
    await dialog.locator('#card-description').click();
    await dialog.locator('#card-description').fill('# Heading\n**Night** insertion with `code`\n- Cover the flank\n[Safe](https://example.com) [Bad](javascript:alert) [Data](data:text/html,hello)\n<script>alert(1)</script>');
    await dialog.getByLabel('Card title').click();
    await expect(dialog.locator('#card-description b')).toHaveText('Night');
    await expect(dialog.locator('#card-description li')).toHaveText('Cover the flank');
    await expect(dialog.locator('#card-description script')).toHaveCount(0);
    await expect(dialog.locator('#card-description h4')).toHaveText('Heading');
    await expect(dialog.locator('#card-description code')).toHaveText('code');
    const safe = dialog.getByRole('link', { name: 'Safe' });
    await expect(safe).toHaveAttribute('rel', /noreferrer/);
    await expect(dialog.getByRole('link', { name: 'Bad' })).toHaveCount(0);
    await expect(dialog.getByRole('link', { name: 'Data' })).toHaveCount(0);
    const popup = page.waitForEvent('popup');
    await safe.click();
    await (await popup).close();
    await expect(dialog.locator('textarea#card-description')).toHaveCount(0);
    await safe.focus();
    await safe.press('Enter');
    await expect(dialog.locator('textarea#card-description')).toHaveCount(0);
    await expect(dialog.getByText('Markdown supported. Click to edit')).toBeVisible();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await page.locator('[data-card="c4"]').click();
    await expect(page.getByRole('dialog', { name: 'Card details' }).locator('#card-description b')).toHaveText('Night');
});
