import { expect, test, type Page } from '@playwright/test';
import { mockApi, type Role } from '../mock-api';
import { now } from './fixtures';
import { opsData, opsHandlers, type OpsData, type Sent } from './handlers';

async function open(page: Page, path: string, { role = 'admin', data }: { role?: Role; data?: Partial<OpsData> } = {}) {
    const sent: Sent[] = [];
    await page.clock.setFixedTime(now);
    await mockApi(page, { role, notifications: [], extra: opsHandlers(opsData(data), sent) });
    await page.goto(path);
    return sent;
}

test('the campaigns list groups by status and opens a campaign', async ({ page }) => {
    await open(page, '/operations/campaigns');
    await expect(page.locator('.sec2 h4')).toHaveText(['Current', 'Upcoming', 'Past']);
    await expect(page.locator('a.cl b')).toHaveText(['Kestrel Ridge', 'Saltmarsh', 'Hollow Crown', 'Dry Season']);
    await expect(page.locator('a.cl').first()).toContainText('7 played · 5 to come');
    await page.getByRole('link', { name: /Hollow Crown/ }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns\/c-hollow$/);
    await expect(page.locator('.h2x')).toHaveText('Hollow Crown');
});

test('a member sees no create or edit actions', async ({ page }) => {
    await open(page, '/operations/campaigns/c-kestrel', { role: 'member' });
    await expect(page.locator('.h2x')).toHaveText('Kestrel Ridge');
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Add intel' })).toHaveCount(0);
    await page.goto('/operations/campaigns');
    await expect(page.getByRole('link', { name: 'New campaign' })).toHaveCount(0);
});

test('the campaign shows its next mission and pages through operations', async ({ page }) => {
    await open(page, '/operations/campaigns/c-kestrel');
    await expect(page.getByTestId('next-mission')).toContainText('Iron Wake 3');
    await expect(page.getByTestId('next-mission')).toContainText('Sat 12 Dec, 19:00 · in 2 days');
    await expect(page.locator('.rich-view[data-ready]').first()).toContainText('Support the partner force');
    await expect(page.locator('.cnt')).toHaveText('1 – 3 of 5');
    await page.getByRole('button', { name: 'Later operations' }).click();
    await expect(page.locator('.cnt')).toHaveText('3 – 5 of 5');
    await expect(page.getByTestId('operation-tile').first()).toContainText('Iron Wake');
});

test('an unknown campaign shows not found', async ({ page }) => {
    await open(page, '/operations/campaigns/c-gone');
    await expect(page.getByText('Campaign not found')).toBeVisible();
    await page.getByRole('link', { name: 'All campaigns' }).last().click();
    await expect(page).toHaveURL(/\/operations\/campaigns$/);
});

test('no campaigns shows the empty state with a create action', async ({ page }) => {
    await open(page, '/operations/campaigns', { data: { campaigns: [] } });
    await expect(page.getByText('No campaigns yet')).toBeVisible();
    await page.getByRole('link', { name: 'New campaign' }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns\/new$/);
});

test('creating a campaign posts the name, status, start and Quill delta brief', async ({ page }) => {
    const sent = await open(page, '/operations/campaigns/new');
    await expect(page.getByRole('button', { name: 'Create' })).toHaveAttribute('aria-disabled', 'true');
    await page.getByLabel('Name').fill('Thin Ice');
    await page.getByLabel('Start date').fill('2027-02-06');
    await page.locator('.ql-editor').first().click();
    await page.keyboard.type('Cross the frozen lake.');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns$/);
    const post = sent.find(item => item.method === 'POST' && item.path === '/campaigns');
    expect(post?.body).toMatchObject({ name: 'Thin Ice', status: 2, start: '2027-02-06T00:00:00.000Z' });
    expect(JSON.parse((post?.body as { summary: string }).summary)).toEqual({ ops: [{ insert: 'Cross the frozen lake.\n' }] });
});

test('editing a campaign saves with PUT and deleting it confirms first', async ({ page }) => {
    const sent = await open(page, '/operations/campaigns/c-kestrel/edit');
    await expect(page.getByLabel('Name')).toHaveValue('Kestrel Ridge');
    await page.getByLabel('Name').fill('Kestrel Ridge North');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns\/c-kestrel$/);
    expect(sent.find(item => item.method === 'PUT')?.body).toMatchObject({ id: 'c-kestrel', name: 'Kestrel Ridge North', status: 0 });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    await page.getByRole('button', { name: 'Delete campaign' }).click();
    await expect(page.getByRole('dialog')).toContainText('This deletes 5 operations, their 12 missions with WARNOs');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Delete campaign' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete campaign' }).click();
    await expect(page).toHaveURL(/\/operations\/campaigns$/);
    expect(sent.some(item => item.method === 'DELETE' && item.path === '/campaigns/c-kestrel')).toBe(true);
});
