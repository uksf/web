import { expect, test, type Page } from '@playwright/test';
import { delay, http, HttpResponse, type RequestHandler } from 'msw';
import { apiUrl } from '../mock-api';
import { hartley, mockProfile, whitlock } from './profile-mock';

const selfId = '64a000000000000000000001';
const otherId = '64a000000000000000000002';
const deployment = { operations: 12, fieldHours: 42.5, lastDeployed: '2026-10-31T12:00:00Z', mostPlayedMap: 'Altis', mostPlayedCampaign: null, campaigns: [], attendance: [{ week: '2026-10-26', nights: 2 }], inField: { accuracyPercent: null, onFootMetres: 84000, flownMetres: null, timesWounded: 12, timesUnconscious: 7, explosivesPlaced: 3 } };
const handlers = [
    http.get(`${apiUrl}/units`, () => HttpResponse.json([])),
    http.get(`${apiUrl}/accounts/training`, ({ request }) => HttpResponse.json([{ id: new URL(request.url).searchParams.get('ids'), trainings: ['m1'] }])),
    http.get(`${apiUrl}/trainings`, () => HttpResponse.json([{ id: 'm1', name: 'Medical 1', shortName: 'Med 1', categoryId: 'medical' }, { id: 'm2', name: 'Medical 2', shortName: 'Med 2', categoryId: 'medical' }])),
    http.get(`${apiUrl}/training-categories`, () => HttpResponse.json([{ id: 'medical', name: 'Medical' }])),
    http.get(`${apiUrl}/accounts/:id/qualifications`, () => HttpResponse.json({ medic: true, engineer: false })),
    http.get(`${apiUrl}/accounts/:id/deployments`, () => HttpResponse.json(deployment))
];
async function setup(page: Page, role: 'member' | 'admin', extra: RequestHandler[] = []) {
    await mockProfile(page, { role, self: { ...hartley, id: selfId }, others: { [otherId]: { ...whitlock, id: otherId } }, extra: [...extra, ...handlers] });
}
function requests(page: Page) {
    const seen: string[] = [];
    page.on('request', request => { if (request.url().startsWith(apiUrl)) seen.push(request.url().slice(apiUrl.length)); });
    return seen;
}

test('owner sees held training, qualifications and deployments', async ({ page }) => {
    const seen = requests(page);
    await setup(page, 'member');
    await page.goto('/profile');
    await expect(page.getByLabel('Med 1: held')).toBeVisible();
    await expect(page.getByLabel('Med 2: not held')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Training and qualifications' }).getByText('Medic', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Deployments' })).toContainText('42.5');
    expect(seen).toContain(`/accounts/${selfId}/qualifications`);
    expect(seen).toContain(`/accounts/${selfId}/deployments`);
});

test('Command sees another member qualifications and deployments', async ({ page }) => {
    const seen = requests(page);
    await setup(page, 'admin');
    await page.goto(`/profile/${otherId}`);
    await expect(page.getByRole('region', { name: 'Training and qualifications' }).getByText('Medic', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Deployments' })).toContainText('Altis');
    expect(seen).toContain(`/accounts/${otherId}/qualifications`);
    expect(seen).toContain(`/accounts/${otherId}/deployments`);
});

test('member never requests private data for another account', async ({ page }) => {
    const seen = requests(page);
    await setup(page, 'member');
    await page.goto(`/profile/${otherId}`);
    await expect(page.getByRole('region', { name: 'Current posting' })).toContainText('Air Troop');
    await page.waitForLoadState('networkidle');
    expect(seen.filter(path => /accounts\/training|\/qualifications|\/deployments/.test(path))).toEqual([]);
    await page.goto('/profile');
    await expect(page.getByLabel('Med 1: held')).toBeVisible();
});

test('null and unavailable figures are hidden', async ({ page }) => {
    await setup(page, 'member');
    await page.goto('/profile');
    const card = page.getByRole('region', { name: 'Deployments' });
    await expect(card).toContainText('84 km');
    await expect(card).not.toContainText('Accuracy');
    await expect(card).not.toContainText('Flown');
    await expect(card).not.toContainText('Campaigns');
    await expect(card).toContainText('12');
    await expect(card).toContainText('Hours in the field');
});

test('null field hours are hidden', async ({ page }) => {
    await setup(page, 'member', [http.get(`${apiUrl}/accounts/:id/deployments`, () => HttpResponse.json({ ...deployment, fieldHours: null }))]);
    await page.goto('/profile');
    const card = page.getByRole('region', { name: 'Deployments' });
    await expect(card).toContainText('Altis');
    await expect(card).not.toContainText('Hours in the field');
});

test('no sessions shows an empty state', async ({ page }) => {
    await setup(page, 'member', [http.get(`${apiUrl}/accounts/:id/deployments`, () => HttpResponse.json({ ...deployment, operations: 0 }))]);
    await page.goto('/profile');
    await expect(page.getByRole('region', { name: 'Deployments' })).toContainText('No deployments recorded');
});

test('deployment loading is visible', async ({ page }) => {
    await setup(page, 'member', [http.get(`${apiUrl}/accounts/:id/deployments`, async () => { await delay(1500); return HttpResponse.json(deployment); })]);
    await page.goto('/profile');
    const card = page.getByRole('region', { name: 'Deployments' });
    await expect(card).toContainText('Loading deployments');
    await expect(card).toContainText('Altis');
});

test('deployment failure retries successfully', async ({ page }) => {
    let calls = 0;
    await setup(page, 'member', [http.get(`${apiUrl}/accounts/:id/deployments`, () => ++calls === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(deployment))]);
    await page.goto('/profile');
    const card = page.getByRole('region', { name: 'Deployments' });
    await expect(card).toContainText('Deployments did not load');
    await card.getByRole('button', { name: 'Try again' }).click();
    await expect(card).toContainText('Altis');
});

const shots = [
    ['own-member', 'member', '/profile', true],
    ['own-command', 'admin', '/profile', true],
    ['other-command', 'admin', `/profile/${otherId}`, true],
    ['other-member', 'member', `/profile/${otherId}`, false]
] as const;
for (const [label, role, path, privateRecord] of shots) {
    for (const [size, width, height] of [['desktop', 1440, 900], ['phone', 375, 812]] as const) {
        test(`${label} ${size} profile screenshot`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await setup(page, role);
            await page.goto(path);
            if (privateRecord) {
                await expect(page.getByRole('region', { name: 'Deployments' })).toContainText('Altis');
                await expect(page.getByRole('region', { name: 'Training and qualifications' }).getByText('Medic', { exact: true })).toBeVisible();
            } else {
                await expect(page.getByRole('region', { name: 'Current posting' })).toContainText('Air Troop');
                await expect(page.getByRole('region', { name: 'Deployments' })).toHaveCount(0);
            }
            await page.screenshot({ path: test.info().outputPath(`profile-wire-${label}-${size}.png`), fullPage: true, animations: 'disabled' });
        });
    }
}

test('two years of attendance fit the phone with correct endpoints', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await setup(page, 'member', [http.get(`${apiUrl}/accounts/:id/deployments`, () => HttpResponse.json({ ...deployment, attendance: [{ week: '2024-10-28', nights: 1 }, { week: '2026-10-26', nights: 2 }] }))]);
    await page.goto('/profile');
    const chart = page.locator('.deployment-weeks');
    await expect(chart.locator('span')).toHaveCount(105);
    const boxes = await chart.evaluate(el => ({ chart: el.getBoundingClientRect().right, last: el.lastElementChild!.getBoundingClientRect().right }));
    expect(boxes.last).toBeLessThanOrEqual(boxes.chart + 0.1);
    await expect(chart.locator('span').last()).toHaveAttribute('title', '2026-10-26: 2 nights');
    await expect(page.locator('.deployment-dates')).toContainText('28 Oct 2024');
    await expect(page.locator('.deployment-dates')).toContainText('26 Oct 2026');
});

test('field privacy uses a decorative lock icon', async ({ page }) => {
    await setup(page, 'member');
    await page.goto('/profile');
    const lock = page.locator('.sbh .mi', { hasText: 'lock' });
    await expect(lock).toHaveAttribute('aria-hidden', 'true');
    await expect(lock).toHaveCSS('text-transform', 'none');
    await expect(lock).toHaveCSS('letter-spacing', 'normal');
    await expect(page.locator('.sbh', { hasText: 'In the field' })).toContainText('Only you and command see this');
});

test('phone deployment figures use the compact shared grid', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await setup(page, 'member');
    await page.goto('/profile');
    const figures = page.locator('.deployment-figures').first();
    await expect(figures.locator('b').first()).toHaveCSS('font-size', '16px');
    await expect(figures.locator('span').first()).toHaveCSS('font-size', '11px');
    await expect(figures).toHaveCSS('gap', '0px');
    const date = figures.locator('div', { hasText: 'Last deployed' }).locator('b');
    const dimensions = await date.evaluate(el => ({ height: el.getBoundingClientRect().height, line: parseFloat(getComputedStyle(el).lineHeight) }));
    expect(dimensions.height).toBeLessThanOrEqual(dimensions.line + 1);
});
