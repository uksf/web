import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

for (const section of ['ranks', 'roles', 'training'] as const) {
    test(`${section} deletion waits for the member census and retries failure`, async ({ page }) => {
        const { state } = await mockCommand(page);
        state.failing.push('GET /command/members');
        const name = section === 'ranks' ? 'Captain' : section === 'roles' ? 'Zeus' : state.trainings[2].name;
        await page.goto(`/command/${section}`);
        await page.getByRole('button', { name: `Delete ${name}`, exact: true }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText('Member data did not load');
        await expect(dialog).not.toContainText('No members have');
        const action = section === 'ranks' ? 'Delete rank' : section === 'roles' ? 'Delete role' : 'Delete training';
        await expect(dialog.getByRole('button', { name: action })).toBeDisabled();
        state.failing.length = 0;
        await dialog.getByRole('button', { name: 'Try again' }).click();
        await expect(dialog.getByRole('button', { name: action })).toBeEnabled();
    });
}

test('an incomplete member census does not permit deletion', async ({ page }) => {
    const { state } = await mockCommand(page);
    state.census = Array.from({ length: 1001 }, (_, index) => ({ ...state.census[0], id: `member-${index}` }));
    await page.goto('/command/roles');
    await page.getByRole('button', { name: 'Delete Zeus', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Member data is incomplete');
    await expect(dialog.getByRole('button', { name: 'Delete role' })).toBeDisabled();
});
