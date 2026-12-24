import { expect, test, type Page } from '@playwright/test';
import { infoState, mockInfo } from './info-mock';

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('board shows five columns with their cards and counts', async ({ page }) => {
    await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks');
    await expect(page.getByRole('heading', { name: 'Unit Tasks' })).toBeVisible();
    await expect(page.locator('.kh span')).toHaveText(['Todo', 'Blocked', 'In Progress', 'Review', 'Done']);
    await expect(page.locator('.kh em')).toHaveText(['2', '1', '2', '1', '4']);
    await expect(column(page, 'In Progress').locator('.kc')).toHaveText([/Drone operator course/, /Update JTAC brevity card/]);
    await expect(page.getByRole('button', { name: 'Board settings' })).toHaveCount(0);
});

test('creating a card posts the title and shows the new card', async ({ page }) => {
    const { sent } = await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks');
    await expect(page.getByRole('button', { name: 'Add' })).toBeDisabled();
    await page.getByLabel('New card title').fill('Plan range day');
    await page.getByLabel('New card title').press('Enter');
    await expect(column(page, 'Todo').locator('.kc')).toHaveCount(3);
    await expect(column(page, 'Todo')).toContainText('Plan range day');
    await expect(page.getByLabel('New card title')).toHaveValue('');
    expect(sent.find(call => call.method === 'POST' && call.path === '/boards/unit-tasks/cards')?.body).toEqual({ title: 'Plan range day' });
});

async function dragToReview(page: Page) {
    const from = await page.locator('[data-card="c1"]').boundingBox();
    const below = await column(page, 'Review').locator('[data-card="c6"]').boundingBox();
    if (!from || !below) throw new Error('layout missing');
    await page.mouse.move(from.x + 20, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(from.x + 60, from.y + 30, { steps: 4 });
    await page.mouse.move(below.x + below.width / 2, below.y + below.height + 20, { steps: 8 });
    await page.mouse.up();
}

test('dragging a card to another column moves it and calls the move API', async ({ page }) => {
    const { sent } = await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks');
    await dragToReview(page);
    await expect(column(page, 'Review').locator('.kc')).toHaveText([/Medic kit list v3/, /Write troop leader course notes/]);
    await expect(column(page, 'Todo').locator('.kc')).toHaveCount(1);
    expect(sent.find(call => call.path === '/boards/unit-tasks/cards/c1/move')?.body).toEqual({ targetColumn: 3, targetIndex: 1 });
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a failed move reloads the board from the server', async ({ page }) => {
    const state = infoState();
    state.moveFails = true;
    const { sent } = await mockInfo(page, 'member', state);
    await page.goto('/information/boards/unit-tasks');
    await dragToReview(page);
    await expect.poll(() => sent.filter(call => call.method === 'GET' && call.path === '/boards/unit-tasks').length).toBeGreaterThan(1);
    await expect(column(page, 'Todo').locator('.kc')).toHaveCount(2);
    await expect(column(page, 'Review').locator('.kc')).toHaveCount(1);
});

test('done column loads more cards in batches of twenty', async ({ page }) => {
    const state = infoState();
    const done = state.board.columns[4];
    done.totalCards = 5;
    state.moreDone = [{ ...done.cards[0], id: 'c11', title: 'Archive old orbat' }];
    const { sent } = await mockInfo(page, 'member', state);
    await page.goto('/information/boards/unit-tasks');
    await column(page, 'Done').getByRole('button', { name: 'Load more' }).click();
    await expect(column(page, 'Done')).toContainText('Archive old orbat');
    await expect(column(page, 'Done').getByRole('button', { name: 'Load more' })).toHaveCount(0);
    expect(sent.some(call => call.path === '/boards/unit-tasks/done?skip=4&take=20')).toBe(true);
});

test('card detail opens from ?card=, edits fields and posts comments', async ({ page }) => {
    const { sent } = await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks?card=c4');
    const dialog = page.getByRole('dialog', { name: 'Card details' });
    await expect(dialog.getByLabel('Card title')).toHaveValue('Drone operator course');
    await expect(dialog).toContainText('Unit Tasks / In Progress');
    await expect(dialog).toContainText('First session booked for Thursday.');
    await dialog.getByRole('tab', { name: /Activity/ }).click();
    await expect(dialog.locator('.act b')).toHaveText(['Cpl.Okafor.N', 'Maj.Ashworth.R', 'Maj.Ashworth.R']);
    await dialog.getByRole('tab', { name: /Comments/ }).click();
    await dialog.getByLabel('Write a comment').fill('I can run the second evening.');
    await dialog.getByLabel('Write a comment').press('Enter');
    await expect(dialog.locator('.cm').first()).toContainText('I can run the second evening.');
    expect(sent.find(call => call.method === 'PUT' && call.path === '/commentthread/thread-c4')?.body).toEqual({ content: 'I can run the second evening.' });

    await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
    await dialog.getByLabel('Card title').fill('Drone operator course v2');
    await dialog.getByRole('button', { name: 'Remove Training label' }).click();
    await dialog.getByRole('combobox', { name: 'Assignee' }).click();
    await page.getByRole('option', { name: 'Sgt.Holloway.P' }).click();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/information\/boards\/unit-tasks$/);
    expect(sent.find(call => call.method === 'PUT' && call.path === '/boards/unit-tasks/cards/c4')?.body).toEqual({ title: 'Drone operator course v2', detail: 'Run a two-evening course for FPV drone pairs. Cover launch, recovery, and spotting for mortars.', labels: [], assigneeId: 'm-holloway' });
    await expect(page.locator('[data-card="c4"]')).toContainText('Sgt.Holloway.P');
});

test('deleting a card asks for confirmation first', async ({ page }) => {
    const { sent } = await mockInfo(page, 'member');
    await page.goto('/information/boards/unit-tasks');
    await page.locator('[data-card="c3"]').click();
    const dialog = page.getByRole('dialog', { name: 'Card details' });
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('dialog', { name: 'Delete the card Replace old boat models?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeVisible();
    expect(sent.some(call => call.method === 'DELETE')).toBe(false);
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await page.locator('.info-confirm').getByRole('button', { name: 'Delete' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('[data-card="c3"]')).toHaveCount(0);
    expect(sent.some(call => call.method === 'DELETE' && call.path === '/boards/unit-tasks/cards/c3')).toBe(true);
});

test('card without a thread creates one', async ({ page }) => {
    const state = infoState();
    state.board.columns[0].cards[0].commentThreadId = null;
    const { sent } = await mockInfo(page, 'member', state);
    await page.goto('/information/boards/unit-tasks?card=c1');
    await expect(page.getByRole('dialog', { name: 'Card details' })).toContainText('No comments yet');
    expect(sent.some(call => call.method === 'POST' && call.path === '/boards/unit-tasks/cards/c1/commentthread')).toBe(true);
});

test('board access denied and missing board states', async ({ page }) => {
    const state = infoState();
    state.boardStatus = 403;
    await mockInfo(page, 'member', state);
    await page.goto('/information/boards/unit-tasks');
    await expect(page).toHaveURL(/\/information\/boards\/unit-tasks$/);
    await expect(page.getByRole('alert')).toHaveText(/You don't have access to this board/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('link', { name: 'Back to Boards' }).click();
    await expect(page).toHaveURL(/\/information\/boards$/);
    state.boardStatus = 200;
    await page.goto('/information/boards/missing');
    await expect(page.getByText('Board not found')).toBeVisible();
});

test('logged out visitor is sent to login', async ({ page }) => {
    await mockInfo(page, 'guest');
    await page.goto('/information/boards/unit-tasks');
    await expect(page).toHaveURL(/\/login/);
});

test('board settings event refetches the server board', async ({ page }) => {
    const state = infoState();
    const { hubs } = await mockInfo(page, 'member', state);
    await page.goto('/information/boards/unit-tasks');
    await expect(page.getByRole('heading', { name: 'Unit Tasks' })).toBeVisible();
    await expect.poll(() => hubs.connected('board')).toBe(true);
    state.board.name = 'Renamed board';
    hubs.send('board', 'ReceiveBoardUpdated', { boardId: 'unit-tasks' });
    await expect(page.getByRole('heading', { name: 'Renamed board' })).toBeVisible();
});

test('card updates do not erase unsaved board settings', async ({ page }) => {
    const state = infoState();
    const { hubs, sent } = await mockInfo(page, 'admin', state);
    await page.goto('/information/boards/unit-tasks');
    await page.getByRole('button', { name: 'Board settings' }).click();
    await page.getByLabel('Board name').fill('My unsaved name');
    await expect.poll(() => hubs.connected('board')).toBe(true);
    const before = sent.filter(call => call.path === '/boards/unit-tasks' && call.method === 'GET').length;
    state.board.columns[0].cards[0].title = 'Updated card';
    hubs.send('board', 'ReceiveCardUpdated', { boardId: 'unit-tasks' });
    await expect.poll(() => sent.filter(call => call.path === '/boards/unit-tasks' && call.method === 'GET').length).toBeGreaterThan(before);
    await expect(page.getByLabel('Board name')).toHaveValue('My unsaved name');
});
