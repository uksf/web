import { expect, test, type Locator, type Page } from '@playwright/test';
import { mockCommand } from './command-mock';

type Geometry = { offsets: { item: string; offset: number }[]; buttons: { name: string; height: string; left: string; right: string }[]; standard: { height: string; padding: string } };

const geometry = (form: Locator) => form.evaluate((row): Geometry => {
    const box = row.getBoundingClientRect();
    const centre = box.top + box.height / 2;
    const items = [...row.querySelectorAll<HTMLElement>('.ki, button, :scope > .mi')];
    const offsets = items.map(item => {
        const rect = item.getBoundingClientRect();
        return { item: `${item.tagName.toLowerCase()} ${item.textContent?.trim() || item.querySelector('input')?.getAttribute('aria-label')}`, offset: Math.abs(rect.top + rect.height / 2 - centre) };
    });
    const buttons = [...row.querySelectorAll('button')].map(button => {
        const style = getComputedStyle(button);
        return { name: button.textContent ?? '', height: style.height, left: style.paddingLeft, right: style.paddingRight };
    });
    const root = getComputedStyle(document.documentElement);
    return { offsets, buttons, standard: { height: root.getPropertyValue('--button-height').trim(), padding: root.getPropertyValue('--space-14').trim() } };
});

async function expectStandardRow(form: Locator, buttons: string[]) {
    await expect(form).toBeVisible();
    const { offsets, buttons: styles, standard } = await geometry(form);
    expect(standard).toEqual({ height: '36px', padding: '14px' });
    expect(offsets.filter(entry => entry.offset > 1)).toEqual([]);
    expect(styles).toEqual(buttons.map(name => ({ name, height: standard.height, left: standard.padding, right: standard.padding })));
}

async function open(page: Page, path: string) {
    await mockCommand(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
}

test('the roles add and edit rows centre the field and use standard buttons', async ({ page }) => {
    await open(page, '/command/roles');
    await page.getByRole('button', { name: 'Add role' }).click();
    await expectStandardRow(page.getByRole('form', { name: 'New role' }), ['Add', 'Cancel']);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Edit Gunner', exact: true }).click();
    await expectStandardRow(page.getByRole('form', { name: 'Edit Gunner' }), ['Save', 'Cancel']);
});

test('the roles add row only shows after Add role and closes after cancel and save', async ({ page }) => {
    await open(page, '/command/roles');
    await expect(page.getByTestId('role-row').first()).toBeVisible();
    await expect(page.getByRole('form')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add role' }).click();
    await page.getByRole('form', { name: 'New role' }).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('form')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add role' }).click();
    const form = page.getByRole('form', { name: 'New role' });
    await form.getByLabel('Role name').fill('Signaller');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByTestId('role-row').filter({ hasText: 'Signaller' })).toHaveCount(1);
    await expect(page.getByRole('form')).toHaveCount(0);
});

test('the ranks add and edit rows centre the fields and use standard buttons', async ({ page }) => {
    await open(page, '/command/ranks');
    await page.getByRole('button', { name: 'Add rank' }).click();
    await expectStandardRow(page.getByRole('form', { name: 'New rank' }), ['Add', 'Cancel']);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Edit Corporal', exact: true }).click();
    await expectStandardRow(page.getByRole('form', { name: 'Edit Corporal' }), ['Save', 'Cancel']);
});

test('the training add, edit and category rows centre the fields and use standard buttons', async ({ page }) => {
    await open(page, '/command/training');
    await page.getByRole('button', { name: 'Add training' }).click();
    await expectStandardRow(page.getByRole('form', { name: 'New training' }), ['Add', 'Cancel']);
    await page.getByRole('button', { name: 'Cancel' }).click();
    const edit = page.getByRole('button', { name: /^Edit / }).first();
    const name = (await edit.getAttribute('aria-label'))!;
    await edit.click();
    await expectStandardRow(page.getByRole('form', { name }), ['Save', 'Cancel']);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Add category' }).click();
    await expectStandardRow(page.getByRole('form', { name: 'New category' }), ['Add', 'Cancel']);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Rename Medical' }).click();
    await expectStandardRow(page.getByRole('form', { name: 'Rename Medical' }), ['Save', 'Cancel']);
});
