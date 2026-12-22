import { expect, test } from '@playwright/test';
import { mockApi } from '../mock-api';
import { personnelMocks, type PersonnelData } from './personnel-mocks';

const loa = (id: string, name: string, state: number): NonNullable<PersonnelData['current']>[number] => ({
    id, name, start: '2026-10-20T12:00:00Z', end: '2026-10-28T12:00:00Z', submitted: '2026-10-01T09:00:00Z',
    state, reason: `Reason for ${name}`, emergency: false, late: false, inChainOfCommand: false, longTerm: false
});

test('the leave count is distinct members and a rejected LOA is dimmed on desktop and listed on a phone', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-10-26T12:00:00Z') });
    await page.setViewportSize({ width: 1440, height: 900 });
    const current = [
        loa('a', 'Pte.Same.A', 1),
        loa('b', 'Pte.Same.A', 1),
        loa('c', 'Pte.Pending.B', 0),
        loa('d', 'Pte.Rejected.C', 2)
    ];
    await mockApi(page, { role: 'admin', extra: personnelMocks({ current, future: [] }).handlers });
    await page.goto('/personnel/loas');
    await expect(page.getByText('Members · 2 on leave today')).toBeVisible();
    await expect(page.locator('.p4gr', { hasText: 'Pte.Rejected.C' })).toHaveClass(/qdim/);
    await expect(page.locator('.p4gr', { hasText: 'Pte.Pending.B' })).not.toHaveClass(/qdim/);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/personnel/loas');
    await expect(page.getByText('Pte.Rejected.C')).toBeVisible();
    await expect(page.getByText('Pte.Pending.B')).toBeVisible();
    await page.goto('/personnel/loas?date=select&day=2026-10-26');
    await expect(page.getByText('Pte.Pending.B')).toBeVisible();
    await expect(page.getByText('Pte.Rejected.C')).toHaveCount(0);
    await expect(page.locator('.qct')).toHaveText('2');
});
