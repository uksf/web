import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { apiUrl } from '../mock-api';
import { mockProfile } from './profile-mock';

const units = [
    { id: 'unit-jsfaw', name: 'Joint Special Forces Aviation Wing', callsign: 'VIPER' },
    { id: 'unit-air', name: 'Air Troop', callsign: 'HAWK 2' },
    { id: 'unit-sabre', name: 'Sabre Squadron', callsign: 'SABRE' }
];

const categories = [
    { id: 'cat-phases', name: 'Phases' },
    { id: 'cat-medical', name: 'Medical' },
    { id: 'cat-fire', name: 'Fire support' }
];

const trainings = [
    { id: 't-p1', name: 'Phase 1', shortName: 'P1', categoryId: 'cat-phases' },
    { id: 't-p2', name: 'Phase 2', shortName: 'P2', categoryId: 'cat-phases' },
    { id: 't-p3', name: 'Phase 3', shortName: 'P3', categoryId: 'cat-phases' },
    { id: 't-p4', name: 'Phase 4', shortName: 'P4', categoryId: 'cat-phases' },
    { id: 't-m1', name: 'Medical 1', shortName: 'Med 1', categoryId: 'cat-medical' },
    { id: 't-m2', name: 'Medical 2', shortName: 'Med 2', categoryId: 'cat-medical' },
    { id: 't-m3', name: 'Medical 3', shortName: 'Med 3', categoryId: 'cat-medical' },
    { id: 't-fac', name: 'Forward air controller', shortName: 'FAC', categoryId: 'cat-fire' },
    { id: 't-mortar', name: 'Mortar', shortName: 'Mortar', categoryId: 'cat-fire' }
];

const held = [{ id: 'member-1', trainings: ['t-p1', 't-p2', 't-p3', 't-p4', 't-m1', 't-m2', 't-fac'] }];

const catalogue = [
    http.get(`${apiUrl}/units`, () => HttpResponse.json(units)),
    http.get(`${apiUrl}/accounts/training`, () => HttpResponse.json(held)),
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

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-04T12:00:00Z'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('own profile shows the assigned unit callsign, not another unit the member also belongs to', async ({ page }) => {
    const seen = watch(page);
    await mockProfile(page, { extra: catalogue });
    await page.goto('/profile');
    const posting = page.getByRole('region', { name: 'Current posting' });
    await expect(posting.getByRole('term').filter({ hasText: 'Callsign' })).toBeVisible();
    await expect(posting.getByRole('definition').filter({ hasText: 'VIPER' })).toBeVisible();
    await expect(posting).not.toContainText('HAWK 2');
    await expect.poll(() => seen).toContain('GET /units');
});

test('a command viewer sees held training groups from the training endpoints', async ({ page }) => {
    const seen = watch(page);
    await mockProfile(page, { role: 'admin', extra: catalogue });
    await page.goto('/profile');
    const training = page.getByRole('region', { name: 'Training and qualifications' });
    await expect(training).toContainText('7 held');
    await expect(training.getByText('Phases', { exact: true })).toBeVisible();
    await expect(training).toContainText('4/4');
    await expect(training.locator('.stp.on')).toHaveText(['P1', 'P2', 'P3', 'P4', 'Med 1', 'Med 2']);
    await expect(training.locator('.stp:not(.on)')).toHaveText(['Med 3']);
    await expect(training).toContainText('2/3');
    await expect(training.locator('.tch')).toHaveText(['FAC']);
    await expect(training).not.toContainText('Mortar');
    await expect(training.locator('.qrow')).toHaveCount(0);
    await expect.poll(() => seen.some(item => item.startsWith('GET /accounts/training?') && item.includes('ids=member-1'))).toBe(true);
    await expect.poll(() => seen).toContain('GET /trainings');
    await expect.poll(() => seen).toContain('GET /training-categories');
});

test('a member without command does not request training', async ({ page }) => {
    const seen = watch(page);
    await mockProfile(page, { extra: catalogue });
    await page.goto('/profile');
    await expect(page.getByRole('region', { name: 'Current posting' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('region', { name: 'Training and qualifications' })).toHaveCount(0);
    expect(seen.some(item => item.includes('/accounts/training'))).toBe(false);
});

test('viewing another member shows that member\'s assigned callsign', async ({ page }) => {
    await mockProfile(page, { role: 'admin', extra: catalogue });
    await page.goto('/profile/member-2');
    const posting = page.getByRole('region', { name: 'Current posting' });
    await expect(posting.getByRole('definition').filter({ hasText: 'HAWK 2' })).toBeVisible();
    await expect(posting).not.toContainText('VIPER');
});
