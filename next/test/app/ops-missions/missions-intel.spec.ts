import { expect, test, type Page } from '@playwright/test';
import { mockApi, type Role } from '../mock-api';
import { now } from './fixtures';
import { opsData, opsHandlers, type Sent } from './handlers';

const iron = '/operations/campaigns/c-kestrel/operations/o-iron';
const iw3 = `${iron}/missions/m-iw3`;

async function open(page: Page, path: string, role: Role = 'admin') {
    const sent: Sent[] = [];
    await page.clock.setFixedTime(now);
    await mockApi(page, { role, notifications: [], extra: opsHandlers(opsData(), sent) });
    await page.goto(path);
    return sent;
}

test('the operation lists its missions newest first and opens one', async ({ page }) => {
    await open(page, iron);
    await expect(page.locator('.h2x')).toHaveText('Iron Wake');
    await expect(page.locator('.facts').first()).toContainText('2 played · 3 to come');
    await expect(page.getByTestId('mission-tile').locator('.h b')).toHaveText(['Iron Wake 5', 'Iron Wake 4', 'Iron Wake 3', 'Iron Wake 2']);
    await expect(page.getByTestId('mission-tile').first()).toContainText('No mission file');
    await page.getByRole('link', { name: 'Iron Wake 3' }).first().click();
    await expect(page).toHaveURL(/m-iw3$/);
});

test('the mission shows the WARNO, its contents and its intel', async ({ page }) => {
    await open(page, iw3);
    await expect(page.locator('.h2x')).toHaveText('Iron Wake 3');
    await expect(page.locator('.wd[data-ready], .rich-view[data-ready]').first()).toBeAttached();
    await expect(page.getByRole('navigation', { name: 'On this page' })).toContainText('Intel');
    await expect(page.locator('.ilist a')).toHaveText([/Objective Anvil target pack/, /LZ Wren approach photos/]);
});

test('launching an auto-launch mission needs Shift, then posts the launch', async ({ page }) => {
    const sent = await open(page, iw3);
    await page.getByRole('button', { name: 'Launch now' }).click();
    await expect(page.getByText(/launches by itself at 19:00/)).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Launch now' }).click({ modifiers: ['Shift'] });
    await expect.poll(() => sent.some(item => item.method === 'POST' && item.path.endsWith('/missions/m-iw3/launch'))).toBe(true);
});

test('a member reads the WARNO without edit, delete or launch', async ({ page }) => {
    await open(page, iw3, 'member');
    await expect(page.locator('.h2x')).toHaveText('Iron Wake 3');
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete mission' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Launch/ })).toHaveCount(0);
    await page.goto(`${iw3}/warno`);
    await expect(page.locator('.h2x')).toHaveText('Iron Wake 3 WARNO');
    await expect(page.locator('form')).toHaveCount(0);
});

test('editing a mission saves the schedule, file and WARNO delta', async ({ page }) => {
    const sent = await open(page, `${iw3}/edit`);
    await expect(page.getByLabel('Title')).toHaveValue('Iron Wake 3');
    await page.getByLabel('Title').fill('Iron Wake 3 (re-run)');
    await page.getByLabel('Time').fill('20:30');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(/m-iw3$/);
    const put = sent.find(item => item.method === 'PUT');
    expect(put?.path).toBe('/campaigns/c-kestrel/operations/o-iron/missions/m-iw3');
    expect(put?.body).toMatchObject({ id: 'm-iw3', title: 'Iron Wake 3 (re-run)', serverId: 's-main', missionName: 'kr_iron_wake_3.Chernarus.pbo', autoLaunch: true, scheduledTime: '2026-12-12T20:30:00.000Z' });
    expect(JSON.parse((put?.body as { warno: string }).warno).ops.length).toBeGreaterThan(3);
});

test('a new mission defaults to the main server and next Saturday at 19:00', async ({ page }) => {
    const sent = await open(page, `${iron}/missions/new`);
    await expect(page.getByLabel('Date')).toHaveValue('2026-12-12');
    await expect(page.getByLabel('Time')).toHaveValue('19:00');
    await page.getByLabel('Title').fill('Iron Wake 6');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page).toHaveURL(/o-iron$/);
    expect(sent.find(item => item.method === 'POST')?.body).toMatchObject({ operationId: 'o-iron', title: 'Iron Wake 6', serverId: 's-main', scheduledTime: '2026-12-12T19:00:00.000Z', status: 0 });
});

test('deleting a mission confirms, then returns to the operation', async ({ page }) => {
    const sent = await open(page, iw3);
    await page.getByRole('button', { name: 'Delete mission' }).click();
    await expect(page.getByRole('dialog')).toContainText('This deletes the WARNO and 2 intel pages');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete mission' }).click();
    await expect(page).toHaveURL(/o-iron$/);
    expect(sent.some(item => item.method === 'DELETE' && item.path.endsWith('/missions/m-iw3'))).toBe(true);
});

test('operation create and edit send the brief as a Quill delta', async ({ page }) => {
    const sent = await open(page, '/operations/campaigns/c-kestrel/operations/new');
    await page.getByLabel('Title').fill('Cold Spring');
    await page.locator('.ql-editor').first().click();
    await page.keyboard.type('Hold the spring.');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page).toHaveURL(/c-kestrel$/);
    const post = sent.find(item => item.method === 'POST');
    expect(post?.path).toBe('/campaigns/c-kestrel/operations');
    expect(post?.body).toMatchObject({ campaignId: 'c-kestrel', title: 'Cold Spring', status: 0 });
    expect(JSON.parse((post?.body as { brief: string }).brief)).toEqual({ ops: [{ insert: 'Hold the spring.\n' }] });
    await page.goto(`${iron}/edit`);
    await page.getByRole('button', { name: 'Delete operation' }).click();
    await expect(page.getByRole('dialog')).toContainText('This deletes 5 missions with their WARNOs, and 1 intel page');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete operation' }).click();
    await expect(page).toHaveURL(/c-kestrel$/);
    expect(sent.some(item => item.method === 'DELETE' && item.path === '/campaigns/c-kestrel/operations/o-iron')).toBe(true);
});

for (const [level, base, scope, owner] of [['campaign', '/operations/campaigns/c-kestrel', 0, 'c-kestrel'], ['operation', iron, 1, 'o-iron'], ['mission', iw3, 2, 'm-iw3']] as const) {
    test(`intel at ${level} level can be created`, async ({ page }) => {
        const sent = await open(page, `${base}/intel/new`);
        await page.getByLabel('Title').fill('Weather');
        await page.locator('.ql-editor').first().click();
        await page.keyboard.type('Snow from Friday.');
        await page.getByRole('button', { name: 'Create' }).click();
        await expect(page).toHaveURL(new RegExp(`${owner}$`));
        const post = sent.find(item => item.method === 'POST' && item.path === '/intelpages');
        expect(post?.body).toMatchObject({ scope, ownerId: owner, title: 'Weather' });
        expect(JSON.parse((post?.body as { body: string }).body)).toEqual({ ops: [{ insert: 'Snow from Friday.\n' }] });
    });
}

test('intel can be viewed, edited and deleted', async ({ page }) => {
    const sent = await open(page, `${iw3}/intel/i-anvil`);
    await expect(page.locator('.h2x')).toHaveText('Objective Anvil target pack');
    await expect(page.getByText('Intel for Iron Wake 3')).toBeVisible();
    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Title')).toHaveValue('Objective Anvil target pack');
    await page.getByLabel('Title').fill('Anvil target pack');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(/intel\/i-anvil$/);
    expect(sent.find(item => item.method === 'PUT')?.body).toMatchObject({ id: 'i-anvil', scope: 2, ownerId: 'm-iw3', title: 'Anvil target pack' });
    await page.getByRole('button', { name: 'Delete intel page' }).click();
    await page.getByRole('button', { name: 'Delete intel page' }).last().click();
    await expect(page).toHaveURL(/m-iw3$/);
    expect(sent.some(item => item.method === 'DELETE' && item.path === '/intelpages/i-anvil')).toBe(true);
});

test('an unknown intel page shows not found', async ({ page }) => {
    await open(page, `${iw3}/intel/i-gone`);
    await expect(page.getByText('Intel page not found')).toBeVisible();
});

test('typing a first WARNO keeps every character and saves it', async ({ page }) => {
    const sent = await open(page, `${iron}/missions/m-iw5/warno`);
    await page.locator('.ql-editor').first().click();
    await page.keyboard.type('Move at first light.');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(/m-iw5$/);
    const put = sent.find(item => item.method === 'PUT');
    expect(JSON.parse((put?.body as { warno: string }).warno).ops.map((op: { insert: string }) => op.insert).join('')).toContain('Move at first light.');
});

test('clearing the mission time shows an error and prevents saving', async ({ page }) => {
    const sent = await open(page, `${iw3}/edit`);
    await page.getByLabel('Time').fill('');
    await expect(page.getByText('Enter a valid time')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(sent.filter(item => item.method === 'PUT')).toEqual([]);
});
