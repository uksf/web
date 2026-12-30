import { expect, test, type Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { openRequests } from './cmd-requests/handlers';
import { apiUrl, mockApi } from './mock-api';
import { mockModpack } from './modpack/mock-modpack';
import { opsData, opsHandlers } from './ops-missions/handlers';
import { offlineServers, serversHandlers, fixedNow } from './ops-servers/servers-fixtures';
import { now } from './modpack/fixtures';

const spinning = (page: Page) => page.locator('button[aria-busy="true"]').evaluateAll(nodes => nodes.map(node => {
    const copy = node.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.mi').forEach(icon => icon.remove());
    return node.getAttribute('aria-label') ?? copy.textContent!.trim();
}));

function gate() {
    let open = () => undefined as void;
    const held = new Promise<void>(resolve => { open = resolve; });
    return { open: () => open(), ok: async () => { await held; return new HttpResponse(null, { status: 200 }); } };
}

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 1000 }); });

test('a held approval spins Approve on that card and no other button', async ({ page }) => {
    const review = gate();
    await openRequests(page, {}, { extra: [http.patch(`${apiUrl}/commandrequests/:id`, review.ok)] });
    const card = page.getByRole('article', { name: 'Promotion for Pte.Ellingham.O' });
    await card.getByRole('button', { name: 'Approve' }).click();
    await expect(card.getByRole('button', { name: 'Approve' })).toHaveAttribute('aria-busy', 'true');
    expect(await spinning(page)).toEqual(['Approve']);
    review.open();
    await expect.poll(() => spinning(page)).toEqual([]);
});

test('an override chosen from the menu spins Override after the menu closes', async ({ page }) => {
    const review = gate();
    await openRequests(page, {}, { extra: [http.patch(`${apiUrl}/commandrequests/:id`, review.ok)] });
    await page.getByRole('button', { name: 'Override' }).first().click();
    await page.getByRole('menuitem').first().click();
    await expect.poll(() => spinning(page)).toEqual(['Override']);
    review.open();
    await expect.poll(() => spinning(page)).toEqual([]);
});

test('a held campaign delete does not spin Save', async ({ page }) => {
    const remove = gate();
    await mockApi(page, { role: 'admin', extra: [http.delete(`${apiUrl}/campaigns/c-kestrel`, remove.ok), ...opsHandlers(opsData())] });
    await page.goto('/operations/campaigns/c-kestrel/edit');
    await page.getByRole('button', { name: 'Delete campaign' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete campaign' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Delete campaign' })).toHaveAttribute('aria-busy', 'true');
    expect(await spinning(page)).toEqual(['Delete campaign']);
    await expect(page.getByRole('button', { name: 'Save', includeHidden: true })).not.toHaveAttribute('aria-busy');
    remove.open();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('two held Workshop updates spin their own buttons and leave Install alone', async ({ page }) => {
    await page.clock.setFixedTime(now);
    const update = gate();
    await mockModpack(page, 'admin', undefined, [http.post(`${apiUrl}/workshop/:id/update`, update.ok)]);
    await page.goto('/modpack/workshop');
    const updates = page.getByRole('region', { name: 'Updates available' }).getByRole('button', { name: /^Update / });
    await expect(updates).toHaveCount(2);
    const names = await updates.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')!));
    for (const name of names) await page.getByRole('button', { name }).click();
    await expect.poll(async () => (await spinning(page)).sort()).toEqual([...names].sort());
    await page.getByRole('button', { name: 'Install mod' }).click();
    await page.getByRole('dialog').getByRole('textbox').first().fill('https://steamcommunity.com/sharedfiles/filedetails/?id=123456789');
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Install' })).toBeEnabled();
    expect((await spinning(page)).sort()).toEqual([...names].sort());
    update.open();
    await expect.poll(() => spinning(page)).toEqual([]);
});

test('a held launch spins Launch and not Delete', async ({ page }) => {
    await page.clock.setFixedTime(fixedNow);
    const launch = gate();
    await mockApi(page, { role: 'admin', extra: [http.post(`${apiUrl}/gameservers/:id/launch`, launch.ok), ...serversHandlers({ servers: offlineServers() }, [])] });
    await page.goto('/operations/servers?server=server-quaternary');
    const detail = page.getByTestId('server-detail');
    await detail.getByRole('combobox', { name: 'Mission' }).click();
    await page.getByRole('option').first().click();
    await detail.getByRole('button', { name: 'Launch' }).click();
    await expect.poll(() => spinning(page)).toHaveLength(1);
    expect((await spinning(page))[0]).toMatch(/^Launch/);
    await expect(detail.getByRole('button', { name: /^Delete / })).toBeDisabled();
    launch.open();
    await expect.poll(() => spinning(page)).toEqual([]);
});
