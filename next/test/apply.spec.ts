import { expect, test } from '@playwright/test';
import { renderPage } from './render';

test('application information links to the next step and support channels', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/apply/information', 1440, 1380, false);
    try {
        await expect(page.getByRole('heading', { name: 'Information' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Next', exact: true })).toHaveAttribute('href', '/apply/identity');
        await expect(page.getByRole('link', { name: 'Discord' }).first()).toHaveAttribute('href', 'http://discord.uk-sf.co.uk');
        await expect(page.getByRole('link', { name: 'TeamSpeak (uk-sf.co.uk)' }).first()).toHaveAttribute('href', 'ts3server://uk-sf.co.uk');
    } finally {
        await context.close();
    }
});

test('details checkboxes and role tiles toggle from click and space', async ({ browser }) => {
    const { page, context } = await renderPage(browser, '/apply/details', 1440, 1310, false);
    try {
        const military = page.getByRole('checkbox', { name: 'Are you or have you ever been a member of the military?' });
        await expect(military).toHaveAttribute('aria-checked', 'false');
        await military.click();
        await expect(military).toHaveAttribute('aria-checked', 'true');
        await military.press(' ');
        await expect(military).toHaveAttribute('aria-checked', 'false');
        const nco = page.getByRole('checkbox', { name: 'NCO', exact: true });
        await expect(nco).toHaveAttribute('aria-checked', 'true');
        await nco.press(' ');
        await expect(nco).toHaveAttribute('aria-checked', 'false');
        const officer = page.getByRole('checkbox', { name: 'Officer', exact: true });
        await officer.click();
        await expect(officer).toHaveAttribute('aria-checked', 'true');
    } finally {
        await context.close();
    }
});
