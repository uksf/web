import { expect, test } from '@playwright/test';
import { mockCommand } from './command-mock';

for (const section of ['ranks', 'training', 'units'] as const) {
    test(`phone ${section} confirmation supports cancel and Escape without deleting`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 812 });
        const { state, writes } = await mockCommand(page);
        await page.goto(section === 'units' ? '/command/units?unit=u-air' : `/command/${section}`);
        if (section === 'ranks') await page.getByRole('button', { name: /^Corporal / }).click();
        if (section === 'training') await page.getByRole('button', { name: new RegExp(`^${state.trainings[2].name} `) }).click();
        const open = async () => {
            const label = section === 'ranks' ? 'Delete rank' : section === 'training' ? 'Delete training' : 'Delete unit';
            await page.getByRole('button', { name: label }).click();
        };
        await open();
        const name = section === 'ranks' ? 'Delete Corporal?' : section === 'training' ? `Delete ${state.trainings[2].name}?` : 'Delete Air Troop';
        const cancel = page.getByRole('dialog', { name }).getByRole('button', { name: 'Cancel' });
        await cancel.click();
        await expect(cancel).toHaveCount(0);
        await open();
        await page.keyboard.press('Escape');
        await expect(cancel).toHaveCount(0);
        expect(writes().filter(write => write.method === 'DELETE')).toEqual([]);
        await open();
        const path = section === 'ranks' ? `/ranks/${state.ranks.find(rank => rank.name === 'Corporal')?.id}` : section === 'training' ? `/trainings/${state.trainings[2].id}` : '/units/u-air';
        const action = page.getByRole('dialog', { name }).getByRole('button', { name: section === 'ranks' ? 'Delete rank' : section === 'training' ? 'Delete training' : 'Delete unit' });
        await expect(action).toBeEnabled();
        if (section === 'training') { await action.focus(); await page.keyboard.press('Enter'); }
        else await action.click();
        await expect.poll(() => writes().filter(write => write.method === 'DELETE').map(write => write.path)).toEqual([path]);
    });
}
