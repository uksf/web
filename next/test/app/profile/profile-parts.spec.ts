import { expect, test, type Page } from '@playwright/test';
import { delay, http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { hartley, mockProfile, whitlock } from './profile-mock';

const selfId = '64a000000000000000000001';
const otherId = '64a000000000000000000002';
const self = { ...hartley, id: selfId };
const other = { ...whitlock, id: otherId };
const units = [
    { name: 'Air Troop', callsign: 'HAWK 2' },
    { name: 'Joint Special Forces Aviation Wing', callsign: 'VIPER' }
];
const categories = [{ id: 'medical', name: 'Medical' }, { id: 'fire', name: 'Fire support' }];
const trainings = [
    { id: 'm1', name: 'Medical 1', shortName: 'Med 1', categoryId: 'medical' },
    { id: 'm2', name: 'Medical 2', shortName: 'Med 2', categoryId: 'medical' },
    { id: 'm3', name: 'Medical 3', shortName: 'Med 3', categoryId: 'medical' },
    { id: 'fac', name: 'Forward air controller', shortName: 'FAC', categoryId: 'fire' }
];
const heldById: Record<string, string[]> = { [selfId]: ['m1', 'm2', 'fac'], [otherId]: ['m1'] };
const handlers = [
    http.get(`${apiUrl}/units`, () => HttpResponse.json(units)),
    http.get(`${apiUrl}/accounts/training`, ({ request }) => {
        const ids = new URL(request.url).searchParams.getAll('ids');
        return ids.length === 1 && ids[0] in heldById ? HttpResponse.json([{ id: ids[0], trainings: heldById[ids[0]] }]) : new HttpResponse(null, { status: 400 });
    }),
    http.get(`${apiUrl}/trainings`, () => HttpResponse.json(trainings)),
    http.get(`${apiUrl}/training-categories`, () => HttpResponse.json(categories))
];

function watch(page: Page): string[] {
    const seen: string[] = [];
    page.on('request', request => {
        if (request.url().startsWith(apiUrl)) seen.push(`${request.method()} ${request.url().slice(apiUrl.length)}`);
    });
    return seen;
}

async function setup(page: Page, extra = handlers, role: 'admin' | 'member' = 'admin') {
    await mockProfile(page, { role, self, others: { [otherId]: other }, extra });
}

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-04T12:00:00Z'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const [label, id, path, callsign, count] of [['self', selfId, '/profile', 'VIPER', '3 held'], ['other', otherId, `/profile/${otherId}`, 'HAWK 2', '1 held']] as const) {
    test(`${label} profile requests scoped units and exact training ids`, async ({ page }) => {
        const seen = watch(page);
        await setup(page);
        await page.goto(path);
        const posting = page.getByRole('region', { name: 'Current posting' });
        await expect(posting.getByRole('definition').filter({ hasText: callsign })).toBeVisible();
        const training = page.getByRole('region', { name: 'Training and qualifications' });
        await expect(training).toContainText(count);
        await expect.poll(() => seen).toContain(`GET /units?accountId=${id}`);
        await expect.poll(() => seen).toContain(`GET /accounts/training?ids=${id}`);
        if (label === 'self') {
            await expect(training.getByLabel('Med 2: held')).toBeVisible();
            await expect(training.getByLabel('Med 3: not held')).toBeVisible();
            await expect(training).toContainText('FAC');
        } else {
            await expect(training).not.toContainText('FAC');
        }
    });
}

test('ladder steps expose held and unheld status', async ({ page }) => {
    await setup(page);
    await page.goto('/profile');
    const training = page.getByRole('region', { name: 'Training and qualifications' });
    await expect(training.getByLabel('Med 2: held')).toBeVisible();
    await expect(training.getByLabel('Med 3: not held')).toBeVisible();
});

test('held indicator stays inside its ladder step on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await setup(page);
    await page.goto('/profile');
    const step = page.getByLabel('Med 2: held');
    await expect(step).toBeVisible();
    const box = await step.boundingBox();
    const mark = await step.locator('[aria-hidden="true"]').boundingBox();
    expect(box).not.toBeNull();
    expect(mark).not.toBeNull();
    expect(mark!.y + mark!.height).toBeLessThanOrEqual(box!.y + box!.height);
});

test('unmatched assignment never falls back to a membership', async ({ page }) => {
    await setup(page, [http.get(`${apiUrl}/units`, () => HttpResponse.json([units[0]])), ...handlers]);
    await page.goto('/profile');
    const posting = page.getByRole('region', { name: 'Current posting' });
    await expect(posting).toContainText('Joint Special Forces Aviation Wing');
    await expect(posting).not.toContainText('HAWK 2');
    await expect(posting.getByRole('term').filter({ hasText: 'Callsign' })).toHaveCount(0);
});

test('callsign shows loading then the assigned value', async ({ page }) => {
    await setup(page, [http.get(`${apiUrl}/units`, async () => { await delay(1500); return HttpResponse.json(units); }), ...handlers]);
    await page.goto('/profile');
    const posting = page.getByRole('region', { name: 'Current posting' });
    await expect(posting).toContainText('Loading callsign');
    await expect(posting).toContainText('VIPER');
});

test('callsign failure preserves posting details', async ({ page }) => {
    await setup(page, [http.get(`${apiUrl}/units`, () => new HttpResponse(null, { status: 500 })), ...handlers]);
    await page.goto('/profile');
    const posting = page.getByRole('region', { name: 'Current posting' });
    await expect(posting).toContainText('Callsign did not load');
    await expect(posting).toContainText('Joint Special Forces Aviation Wing');
    await expect(posting).toContainText('Squadron Leader');
});

test('a blank callsign omits the row', async ({ page }) => {
    await setup(page, [http.get(`${apiUrl}/units`, () => HttpResponse.json([{ ...units[1], callsign: ' ' }])), ...handlers]);
    await page.goto('/profile');
    const posting = page.getByRole('region', { name: 'Current posting' });
    await expect(posting).toContainText('Squadron Leader');
    await expect(posting.getByRole('term').filter({ hasText: 'Callsign' })).toHaveCount(0);
});

for (const [label, catalogue] of [['numbered', trainings], ['chips only', trainings.filter(item => item.categoryId === 'fire')]] as const) {
    test(`empty held training shows empty state with ${label} catalogue`, async ({ page }) => {
        await setup(page, [http.get(`${apiUrl}/accounts/training`, () => HttpResponse.json([{ id: selfId, trainings: [] }])), http.get(`${apiUrl}/trainings`, () => HttpResponse.json(catalogue)), ...handlers]);
        await page.goto('/profile');
        const training = page.getByRole('region', { name: 'Training and qualifications' });
        await expect(training).toContainText('No training recorded');
        await expect(training).not.toContainText('Med 3');
    });
}

for (const [path, response] of [['accounts/training', [{ id: selfId, trainings: heldById[selfId] }]], ['trainings', trainings], ['training-categories', categories]] as const) {
    test(`${path} loading is visible`, async ({ page }) => {
        await setup(page, [http.get(`${apiUrl}/${path}`, async () => { await delay(1500); return HttpResponse.json(response); }), ...handlers]);
        await page.goto('/profile');
        const training = page.getByRole('region', { name: 'Training and qualifications' });
        await expect(training).toContainText('Loading training');
        await expect(training).toContainText('3 held');
    });
    test(`${path} failure is visible without a count`, async ({ page }) => {
        await setup(page, [http.get(`${apiUrl}/${path}`, () => new HttpResponse(null, { status: 500 })), ...handlers]);
        await page.goto('/profile');
        const training = page.getByRole('region', { name: 'Training and qualifications' });
        await expect(training).toContainText('Training did not load');
        await expect(training).not.toContainText(' held');
    });
}

test('non-command viewer never reaches forbidden training endpoint for another account', async ({ page }) => {
    const seen = watch(page);
    await setup(page, [http.get(`${apiUrl}/accounts/training`, () => new HttpResponse(null, { status: 403 })), ...handlers], 'member');
    await page.goto(`/profile/${otherId}`);
    await expect(page.getByRole('region', { name: 'Current posting' })).toContainText('HAWK 2');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('region', { name: 'Training and qualifications' })).toHaveCount(0);
    await expect(page.getByText(/permission denied/i)).toHaveCount(0);
    expect(seen.filter(item => item.includes('/accounts/training'))).toEqual([]);
});
