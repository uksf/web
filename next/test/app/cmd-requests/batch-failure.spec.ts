import { expect, test, type Page } from '@playwright/test';
import { apiUrl } from '../mock-api';
import { openRequests } from './handlers';

const request = (page: Page) => page.getByRole('dialog', { name: 'New request' });

async function addRecipients(page: Page) {
    for (const name of ['Pte.Ellingham.O', 'Pte.Dunmore.W']) {
        await request(page).getByRole('combobox', { name: 'Recipients' }).fill(name);
        await page.getByRole('option', { name }).click();
    }
}

async function failSecond(page: Page, error: string) {
    const posts: { recipient: string }[] = [];
    let failed = false;
    await page.route(`${apiUrl}/commandrequests/create/*`, async route => {
        const body = route.request().postDataJSON() as { recipient: string };
        posts.push(body);
        if (body.recipient === 'dunmore' && !failed) {
            failed = true;
            return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error, statusCode: 409 }) });
        }
        return route.fallback();
    });
    return posts;
}

test('a two-recipient discharge keeps only the failed recipient for retry', async ({ page }) => {
    await openRequests(page);
    const posts = await failSecond(page, 'Recipient is already discharged');
    await page.getByRole('button', { name: 'New request' }).click();
    await request(page).getByRole('tab', { name: 'Discharge' }).click();
    await addRecipients(page);
    await request(page).getByLabel('Reason').fill('Inactive');
    await request(page).getByRole('button', { name: 'Submit discharge request' }).click();
    await expect.poll(() => posts.map(item => item.recipient).sort()).toEqual(['dunmore', 'ellingham']);
    await expect(page.getByText('Recipient is already discharged')).toBeVisible();
    await page.getByRole('dialog', { name: 'Recipient is already discharged' }).getByRole('button', { name: 'Close' }).click();
    await expect(request(page)).toBeVisible();
    await expect(request(page).getByRole('button', { name: 'Remove Pte.Dunmore.W' })).toBeVisible();
    await expect(request(page).getByRole('button', { name: 'Remove Pte.Ellingham.O' })).toHaveCount(0);
    await request(page).getByRole('button', { name: 'Submit discharge request' }).click();
    await expect.poll(() => posts.length).toBe(3);
    expect(posts[2].recipient).toBe('dunmore');
    await expect(request(page)).toHaveCount(0);
});

test('a two-recipient rank request keeps only the failed recipient for retry', async ({ page }) => {
    await openRequests(page);
    const posts = await failSecond(page, 'Rank change was rejected');
    await page.getByRole('button', { name: 'New request' }).click();
    await addRecipients(page);
    await request(page).getByRole('combobox', { name: 'New rank', exact: true }).click();
    await page.getByRole('option', { name: 'Lance Corporal', exact: true }).click();
    await request(page).getByLabel('Reason').fill('Both lead fireteams');
    await request(page).getByRole('button', { name: 'Submit 2 requests' }).click();
    await expect.poll(() => posts.map(item => item.recipient).sort()).toEqual(['dunmore', 'ellingham']);
    await expect(page.getByText('Rank change was rejected')).toBeVisible();
    await page.getByRole('dialog', { name: 'Rank change was rejected' }).getByRole('button', { name: 'Close' }).click();
    await expect(request(page)).toBeVisible();
    await expect(request(page).getByRole('button', { name: 'Remove Pte.Dunmore.W' })).toBeVisible();
    await expect(request(page).getByRole('button', { name: 'Remove Pte.Ellingham.O' })).toHaveCount(0);
    await request(page).getByRole('button', { name: 'Submit request' }).click();
    await expect.poll(() => posts.length).toBe(3);
    expect(posts[2].recipient).toBe('dunmore');
    await expect(request(page)).toHaveCount(0);
});
