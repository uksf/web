import { expect, test, type Locator } from '@playwright/test';
import { offlineServers } from './servers-fixtures';
import { openServers } from './setup';

async function hitsItself(target: Locator) {
    return target.evaluate(element => {
        const box = element.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return !!hit && (hit === element || element.contains(hit));
    });
}

test('a server confirmation sits above the shell navigation on a short phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await openServers(page, 'admin', { servers: offlineServers() }, '/operations/servers?server=server-halo');
    await page.getByRole('button', { name: 'Delete HALO' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Deletes the HALO server and its settings');
    const cancel = dialog.getByRole('button', { name: 'Cancel' });
    const confirm = dialog.getByRole('button', { name: 'Delete server' });
    await cancel.scrollIntoViewIfNeeded();
    expect(await hitsItself(cancel)).toBe(true);
    expect(await hitsItself(confirm)).toBe(true);
    const scrim = page.getByTestId('scrim');
    expect(await scrim.evaluate(element => { const box = element.getBoundingClientRect(); return box.top <= 0 && box.bottom >= window.innerHeight && box.left <= 0 && box.right >= window.innerWidth; })).toBe(true);
    const url = page.url();
    await cancel.click();
    await expect(dialog).toHaveCount(0);
    expect(page.url()).toBe(url);
});

test('the kill-all confirmation sits above the shell navigation on a short phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await openServers(page, 'admin');
    await page.getByRole('button', { name: /^dangerous Kill \d+ Arma instance/ }).click();
    const dialog = page.getByRole('alertdialog');
    const cancel = dialog.getByRole('button', { name: 'Cancel' });
    await cancel.scrollIntoViewIfNeeded();
    expect(await hitsItself(cancel)).toBe(true);
    await cancel.click();
    await expect(dialog).toHaveCount(0);
});
