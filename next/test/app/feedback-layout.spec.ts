import { expect, test, type Locator } from '@playwright/test';
import { initialState, mockCommand } from './command-org/command-mock';
import { openRequests } from './cmd-requests/handlers';
import { mockApi } from './mock-api';
import { opsData, opsHandlers } from './ops-missions/handlers';
import { now as opsNow } from './ops-missions/fixtures';
import { roster } from './personnel/fixtures';
import { personnelMocks } from './personnel/personnel-mocks';
import { unitsApi } from './recruit-units/units-fixtures';

const box = (target: Locator) => target.evaluate(element => { const { x, y, width, height } = element.getBoundingClientRect(); return { x, y, width, height }; });

test.beforeEach(async ({ page }) => page.setViewportSize({ width: 1440, height: 1000 }));

test('changing the request type keeps the dialog and its tabs in place', async ({ page }) => {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    const dialog = page.getByRole('dialog', { name: 'New request' });
    const tabs = dialog.getByRole('tab');
    await expect(tabs).toHaveCount(8);
    const dialogBox = await box(dialog);
    const tabBoxes = await Promise.all((await tabs.all()).map(box));
    for (const [index, tab] of (await tabs.all()).entries()) {
        await tab.click();
        expect((await box(dialog)).width, `dialog width on tab ${index}`).toBe(dialogBox.width);
        expect(await Promise.all((await tabs.all()).map(box)), `tab positions on tab ${index}`).toEqual(tabBoxes);
    }
});

test('selecting a member moves nothing in its row, grouped or not', async ({ page }) => {
    for (const path of ['/command/members', '/command/members?group=true']) {
        await mockCommand(page, { state: initialState() });
        await page.goto(path);
        const row = page.getByTestId('member-row').nth(2);
        await expect(row).toBeVisible();
        const parts = row.locator('*');
        const before = await Promise.all((await parts.all()).map(box));
        await row.click();
        await expect(page).toHaveURL(/member=/);
        expect(await Promise.all((await parts.all()).map(box)), path).toEqual(before);
    }
});

test('the member search and view switch stay put when grouping changes', async ({ page }) => {
    await mockCommand(page, { state: initialState() });
    await page.goto('/command/members');
    const fixed = [page.getByLabel('Search members'), page.getByRole('group', { name: 'Members to show' }), page.getByRole('button', { name: 'Group by unit' }), page.getByTestId('member-detail')];
    await expect(fixed[3]!).toBeVisible();
    const before = await Promise.all(fixed.map(box));
    await fixed[2]!.click();
    await expect(page).toHaveURL(/group=true/);
    const after = await Promise.all(fixed.map(box));
    expect(after.map(({ x, y }) => ({ x, y }))).toEqual(before.map(({ x, y }) => ({ x, y })));
});

test('opening a discharge or an LOA keeps the title row in place and shows the detail below it', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-26T12:00:00Z'));
    await mockApi(page, { role: 'admin', extra: personnelMocks().handlers });
    for (const [path, name] of [['/personnel/discharges', /Ruben\.P/], ['/personnel/loas', /Cpl\.Whitlock\.S/]] as const) {
        await page.goto(path);
        const title = page.getByRole('button', { name }).first();
        const label = title.locator('b').first();
        const before = await box(label);
        await title.click();
        await expect(title).toHaveAttribute('aria-expanded', 'true');
        expect(await box(label), path).toEqual(before);
    }
});

for (const width of [1470, 800]) test(`an open LOA on the chart shows its card, and an open past LOA lines its details up with its row at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.clock.setFixedTime(new Date('2026-10-26T12:00:00Z'));
    await mockApi(page, { role: 'admin', extra: personnelMocks().handlers });
    await page.goto('/personnel/loas');
    const [card, detail] = [page.getByTestId('loa-card'), page.getByTestId('loa-detail')];
    await page.getByTestId('loa-gantt').getByRole('button', { name: /Cpl\.Whitlock\.S/ }).click();
    await expect(card).toContainText('Requested');
    await expect(card.getByRole('button', { name: 'Delete' })).toBeVisible();
    expect((await box(card)).width).toBe((await box(page.locator('.loa-item.on .p4gr'))).width);
    await expect(detail).toHaveCount(0);
    const past = page.getByRole('region', { name: 'Past LOAs' });
    const row = past.getByRole('button', { expanded: false }).and(past.locator('.lrow')).first();
    const title = past.locator('.lrow').first().locator('b');
    await row.scrollIntoViewIfNeeded();
    const before = await box(title);
    await row.click();
    expect(await box(title)).toEqual(before);
    await expect(detail.locator('dt')).toHaveText(['Requested', 'Reason']);
    const [dates, name] = [await box(past.locator('.p4d').first()), before];
    expect((await box(detail.locator('dt').first())).x).toBe(dates.x);
    expect((await box(detail.locator('dt').last())).x).toBe(name.x);
    expect((await box(detail)).width).toBe((await box(past.locator('.lrow').first())).width);
});

test('the campaign picker opens campaigns from the list, and a campaign with no operations has no operation picker', async ({ page }) => {
    await page.clock.setFixedTime(opsNow);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData({ operations: [] }), []) });
    await page.goto('/operations/campaigns');
    await expect(page.locator('a.cl').first()).toBeVisible();
    await page.getByRole('button', { name: 'Campaign All campaigns' }).click();
    const campaigns = page.getByRole('menu', { name: 'Campaigns' });
    await expect(campaigns.getByRole('menuitem', { name: 'All campaigns' })).toHaveCount(0);
    await campaigns.getByRole('menuitem', { name: /Kestrel Ridge/ }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns\/c-kestrel$/);
    await expect(page.locator('.h2x')).toHaveText('Kestrel Ridge');
    await expect(campaigns).toHaveCount(0);
    await page.getByRole('button', { name: 'Campaign Kestrel Ridge' }).click();
    await campaigns.getByRole('menuitem', { name: /All campaigns/ }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns$/);
    await page.goBack();
    await expect(page.locator('.nav .pk')).toHaveCount(1);
});

test('every ORBAT card has the same border and connector lines share one opaque colour', async ({ page }) => {
    await mockApi(page, { role: 'member', extra: unitsApi() });
    await page.goto('/units/orbat');
    await expect(page.locator('.u8n')).toHaveCount(16);
    const borders = await page.locator('.u8n').evaluateAll(cards => [...new Set(cards.map(card => getComputedStyle(card).borderTopColor))]);
    expect(borders).toHaveLength(1);
    const lines = await page.locator('.u6oc li').evaluateAll(items => [...new Set(items.flatMap(item => ['::before', '::after'].map(part => getComputedStyle(item, part)).filter(style => style.content !== 'none' && style.borderTopWidth !== '0px').map(style => style.borderTopColor)))]);
    expect(lines).toEqual(['rgb(72, 68, 58)']);
});

test('an open operation menu closes with its picker when a refetch empties the list', async ({ page }) => {
    await page.clock.setFixedTime(opsNow);
    const state = opsData();
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(state, []) });
    await page.goto('/operations/campaigns/c-kestrel');
    const picker = page.getByRole('button', { name: /^Operation / });
    await picker.click();
    await expect(page.getByRole('menu', { name: 'Operations' })).toBeVisible();
    state.operations = [];
    await page.clock.setFixedTime(new Date(opsNow.getTime() + 60_000));
    await page.evaluate(() => { window.dispatchEvent(new Event('offline')); window.dispatchEvent(new Event('online')); });
    await expect(picker).toHaveCount(0);
    await expect(page.getByRole('menu')).toHaveCount(0);
});

for (const nation of [null, undefined, '', 'gbr', 'ZZZ']) {
    test(`a nation of ${JSON.stringify(nation)} keeps the roster and member lists on screen`, async ({ page }) => {
        const label = { '': 'Nation not set', gbr: 'United Kingdom', ZZZ: 'ZZZ' }[nation ?? '']!;
        await mockApi(page, { role: 'admin', extra: personnelMocks({ roster: roster.map((member, index) => index ? member : { ...member, nation }) }).handlers });
        await page.goto('/personnel/roster');
        await expect(page.locator('a.p1tr')).toHaveCount(20);
        await expect(page.locator('a.p1tr').first().getByRole('img', { name: label, exact: true })).toBeVisible();
        const state = initialState();
        state.census = state.census.map(member => ({ ...member, nation: nation as string }));
        await mockCommand(page, { state });
        await page.goto('/command/members');
        await expect(page.getByTestId('member-detail').getByRole('img', { name: label, exact: true })).toBeVisible();
    });
}
