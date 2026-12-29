import { expect, test, type Locator, type Page } from '@playwright/test';
import { openRequests } from './handlers';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'New request' });

function ring(locator: Locator) {
    return locator.evaluate(element => {
        const field = element.closest('.ui-combo');
        if (!(field instanceof HTMLElement)) throw new Error(`${element.getAttribute('aria-label')} has no combobox field`);
        const style = getComputedStyle(field);
        const input = getComputedStyle(element);
        return {
            field: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor} offset ${style.outlineOffset} shadow ${style.boxShadow}`,
            input: `${input.outlineWidth} ${input.outlineStyle} ${input.outlineColor} offset ${input.outlineOffset}`
        };
    });
}

async function tabTo(page: Page, locator: Locator, name: string) {
    for (let step = 0; step < 16; step++) {
        if (await locator.evaluate(element => document.activeElement === element)) return;
        await page.keyboard.press('Tab');
    }
    const active = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || document.activeElement?.tagName);
    throw new Error(`Tab did not reach ${name}; focus stayed on ${active}`);
}

test('Tab to New role and Recipients shows a keyboard focus ring', async ({ page }) => {
    await openRequests(page);
    await page.getByRole('button', { name: 'New request' }).click();
    await dialog(page).getByRole('tab', { name: 'Assign role' }).click();
    const recipients = dialog(page).getByRole('combobox', { name: 'Recipients' });
    const role = dialog(page).getByRole('combobox', { name: 'New role', exact: true });
    const idleRecipients = await ring(recipients);
    const idleRole = await ring(role);
    await tabTo(page, recipients, 'Recipients');
    const focusedRecipients = await ring(recipients);
    expect(focusedRecipients, `Recipients focused ${focusedRecipients.field} / ${focusedRecipients.input} matches unfocused ${idleRecipients.field}`).not.toEqual(idleRecipients);
    expect(focusedRecipients.field.includes('rgb(254, 196, 0) 0px 0px 0px 1px inset'), `Recipients focus indicator ${JSON.stringify(focusedRecipients)}`).toBe(true);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(role).toBeEnabled();
    await tabTo(page, role, 'New role');
    const focusedRole = await ring(role);
    expect(focusedRole, `New role focused ${focusedRole.field} / ${focusedRole.input} matches unfocused ${idleRole.field}`).not.toEqual(idleRole);
    expect(focusedRole.field.includes('rgb(254, 196, 0) 0px 0px 0px 1px inset'), `New role focus indicator ${JSON.stringify(focusedRole)}`).toBe(true);
    expect(`${focusedRecipients.field} ${focusedRecipients.input} ${focusedRole.field} ${focusedRole.input}`, 'focus ring colour').toContain('rgb(254, 196, 0)');
});
