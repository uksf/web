import { expect, test, type Page } from '@playwright/test';
import { mockApi } from '../mock-api';
import { now } from './fixtures';
import { opsData, opsHandlers, type Sent } from './handlers';

const campaign = '/operations/campaigns/c-kestrel';
const operation = `${campaign}/operations/o-iron`;
const mission = `${operation}/missions/m-iw3`;

test.use({ viewport: { width: 375, height: 812 } });

async function open(page: Page, path: string) {
    const sent: Sent[] = [];
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData(), sent) });
    await page.goto(path);
    await expect(page.locator('.h2x, .ehead').first()).toBeVisible();
    return sent;
}

async function fits(page: Page) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
}

test('phone campaign retains its facts, actions and scrollable operations', async ({ page }) => {
    await open(page, campaign);
    await expect(page.locator('.trd').first()).toContainText('5 operations · 12 missions');
    await expect(page.getByRole('link', { name: 'New operation' })).toBeVisible();
    await expect(page.getByTestId('next-mission')).toContainText('Iron Wake 3');
    await expect(page.getByRole('button', { name: 'Operations 3' })).toHaveAttribute('aria-current', 'true');
    await page.getByRole('button', { name: 'Operations 5' }).click();
    await expect(page.getByRole('button', { name: 'Operations 5' })).toHaveAttribute('aria-current', 'true');
    await expect(page.getByTestId('operation-tile').last()).toContainText('First Light');
    await fits(page);
});

test('phone operation retains mission information and navigation', async ({ page }) => {
    await open(page, operation);
    await expect(page.locator('.trd').first()).toContainText('2 played · 3 to come');
    await expect(page.getByRole('link', { name: 'New mission' })).toBeVisible();
    await expect(page.getByTestId('mission-tile').first()).toContainText('No mission file');
    await expect(page.getByRole('button', { name: 'Missions 3' })).toHaveAttribute('aria-current', 'true');
    await fits(page);
    await page.getByRole('button', { name: /Mission All missions/ }).click();
    await page.getByRole('menuitem', { name: /Iron Wake 3/ }).click();
    await expect(page).toHaveURL(/m-iw3$/);
    await fits(page);
});

test('phone mission retains its facts, WARNO, intel and actions', async ({ page }) => {
    await open(page, mission);
    await expect(page.locator('.trd').first()).toContainText('kr_iron_wake_3.Chernarus.pbo');
    await expect(page.getByRole('button', { name: 'Launch now' })).toBeVisible();
    await expect(page.locator('.detail-actions a').first()).toContainText('Edit');
    await expect(page.getByText('Objective Anvil target pack')).toBeVisible();
    await fits(page);
});

test('phone mission edit saves the same fields', async ({ page }) => {
    const sent = await open(page, `${mission}/edit`);
    await expect(page.getByLabel('Server')).toBeVisible();
    await expect(page.getByLabel('Mission file')).toBeVisible();
    await fits(page);
    await page.getByLabel('Title').fill('Iron Wake mobile');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(/m-iw3$/);
    expect(sent.find(item => item.method === 'PUT')?.body).toMatchObject({ title: 'Iron Wake mobile', serverId: 's-main' });
    await fits(page);
});

test('desktop operations gallery retains its paging controls', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, campaign);
    await expect(page.locator('.cnt')).toHaveText('1 – 3 of 5');
    await page.getByRole('button', { name: 'Later operations' }).click();
    await expect(page.locator('.cnt')).toHaveText('3 – 5 of 5');
    await expect(page.getByTestId('operation-tile').first()).toContainText('Iron Wake');
});

test('phone intel retains its content and edit action', async ({ page }) => {
    await open(page, `${mission}/intel/i-anvil`);
    await expect(page.locator('.h2x')).toHaveText('Objective Anvil target pack');
    await expect(page.getByText('Intel for Iron Wake 3')).toBeVisible();
    await fits(page);
    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Title')).toHaveValue('Objective Anvil target pack');
    await fits(page);
});

test('a long brief on a phone shows four lines until the reader opens the rest', async ({ page }) => {
    const data = opsData();
    const words = Array.from({ length: 120 }, (_, index) => `word${index}`).join(' ');
    data.campaigns = data.campaigns.map(item => item.id === 'c-kestrel' ? { ...item, summary: JSON.stringify({ ops: [{ insert: `${words}\n` }] }) } : item);
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(data, []) });
    await page.goto(campaign);
    const preview = page.locator('.brief-preview');
    await expect(preview).toBeVisible();
    expect(Math.round((await preview.boundingBox())!.height)).toBe(87);
    await page.getByRole('button', { name: 'Read the whole brief' }).click();
    await expect(preview).toHaveCount(0);
    const whole = page.locator('.brief-view .ql-editor');
    await expect(whole).toContainText('word119');
    expect((await whole.boundingBox())!.height).toBeGreaterThan(200);
    await fits(page);
});

test('a short brief on a phone needs no button', async ({ page }) => {
    await open(page, '/operations/campaigns/c-hollow');
    await expect(page.locator('.brief-view .ql-editor')).toContainText('Support the Takistani government');
    await expect(page.getByRole('button', { name: 'Read the whole brief' })).toHaveCount(0);
});

test('a brief follows the phone width and stays open once the reader opens it', async ({ page }) => {
    const data = opsData();
    const summary = JSON.stringify({ ops: [{ insert: `${'Hold the ridge line and the road below it. '.repeat(6)}\n` }] });
    data.campaigns = data.campaigns.map(item => item.id === 'c-kestrel' ? { ...item, summary } : item);
    await page.clock.setFixedTime(now);
    await page.setViewportSize({ width: 600, height: 812 });
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(data, []) });
    await page.goto(campaign);
    const more = page.getByRole('button', { name: 'Read the whole brief' });
    await expect(page.locator('.brief-view .ql-editor')).toBeVisible();
    await expect(more).toHaveCount(0);
    await page.setViewportSize({ width: 320, height: 812 });
    await expect(more).toBeVisible();
    await page.setViewportSize({ width: 600, height: 812 });
    await expect(more).toHaveCount(0);
    await page.setViewportSize({ width: 320, height: 812 });
    await more.click();
    await page.setViewportSize({ width: 360, height: 812 });
    await expect(page.locator('.brief-view .ql-editor')).toBeVisible();
    await expect(more).toHaveCount(0);
});
