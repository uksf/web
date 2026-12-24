import { expect, test, type Page } from '@playwright/test';
import { mockApi } from '../mock-api';
import { now } from './fixtures';
import { opsData, opsHandlers, type Sent } from './handlers';

async function open(page: Page, path: string) {
    const sent: Sent[] = [];
    await page.clock.setFixedTime(now);
    await mockApi(page, { role: 'admin', notifications: [], extra: opsHandlers(opsData(), sent) });
    await page.goto(path);
    return sent;
}

const names = (page: Page) => page.getByTestId('file-row').locator('.nm');

test('mission files list newest first, filter, sort and keep the view in the URL', async ({ page }) => {
    await open(page, '/operations/missions');
    await expect(names(page)).toHaveCount(12, { timeout: 15_000 });
    await expect(names(page).first()).toHaveText('kr_iron_wake_3');
    await expect(page.getByTestId('file-row').first()).toContainText('Iron Wake 3');
    await page.getByRole('textbox', { name: 'Filter by mission or map' }).fill('altis');
    await expect(names(page)).toHaveText(['UKSFAltisOps', 'UKSFATCourseV2', 'Persistence_Sandbox']);
    await page.getByRole('button', { name: 'Mission', exact: true }).click();
    await expect(names(page)).toHaveText(['Persistence_Sandbox', 'UKSFAltisOps', 'UKSFATCourseV2']);
    await expect(page).toHaveURL(/filter=altis.*sort=name.*dir=asc/);
    await page.getByRole('textbox', { name: 'Filter by mission or map' }).fill('sumava');
    await expect(page.getByText('No missions match "sumava"')).toBeVisible();
});

test('group by map folds files under each map', async ({ page }) => {
    await open(page, '/operations/missions?group=map');
    await expect(page.locator('.fh3')).toHaveCount(6);
    await expect(names(page)).toHaveCount(0);
    await page.locator('.fh3', { hasText: 'Altis' }).click();
    await expect(names(page)).toHaveText(['UKSFAltisOps', 'UKSFATCourseV2', 'Persistence_Sandbox']);
    await page.locator('.fh3', { hasText: 'Tanoa' }).click();
    await expect(names(page)).toHaveCount(4);
    await page.getByRole('button', { name: 'Open all' }).click();
    await expect(names(page)).toHaveCount(12);
    await page.getByRole('button', { name: 'Close all' }).click();
    await expect(names(page)).toHaveCount(0);
});

test('archived files page through and restore with the hub connection header', async ({ page }) => {
    const sent = await open(page, '/operations/missions');
    await page.getByRole('radio', { name: /Archived/ }).click();
    await expect(page).toHaveURL(/view=archived/);
    await expect(names(page)).toHaveCount(14);
    const header = page.waitForRequest(request => request.url().endsWith('/restore'));
    await page.getByRole('button', { name: 'Restore salt_tide_1' }).click();
    expect(Object.keys((await header).headers())).toContain('hub-connection-id');
    await expect.poll(() => sent.map(item => `${item.method} ${item.path}`)).toContain('POST /missions/salt_tide_1.Malden.pbo/restore');
});

test('archive and confirmed delete send the file path', async ({ page }) => {
    const sent = await open(page, '/operations/missions');
    await page.getByRole('button', { name: 'Archive PATCHINGTEST' }).click();
    await page.getByRole('button', { name: 'Delete kr_iron_wake_3' }).click();
    await expect(page.getByRole('dialog')).toContainText('Iron Wake 3 uses this file');
    await page.getByRole('button', { name: 'Delete mission file' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => sent.map(item => `${item.method} ${item.path}`)).toEqual(expect.arrayContaining(['POST /missions/PATCHINGTEST.VR.pbo/archive', 'DELETE /missions/kr_iron_wake_3.Chernarus.pbo']));
});

test('uploading pbos shows each validation report and rejects other files', async ({ page }) => {
    const sent = await open(page, '/operations/missions');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Upload missions' }).click();
    await (await chooser).setFiles([
        { name: 'kr_warn_1.Chernarus.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('a') },
        { name: 'kr_clean_1.Altis.pbo', mimeType: 'application/octet-stream', buffer: Buffer.from('b') }
    ]);
    await expect(page.locator('.reports3 .bn')).toHaveCount(2);
    await expect(page.locator('.reports3')).toContainText('Missing respawn marker');
    await expect.poll(() => sent.find(item => item.path === '/missions/upload')?.body).toEqual(['kr_warn_1.Chernarus.pbo', 'kr_clean_1.Altis.pbo']);
    await page.getByRole('button', { name: 'Dismiss the report for kr_clean_1.Altis.pbo' }).click();
    await expect(page.locator('.reports3 .bn')).toHaveCount(1);
    const text = await page.evaluateHandle(() => { const data = new DataTransfer(); data.items.add(new File(['x'], 'notes.txt')); return data; });
    await page.locator('.mission-files-page').dispatchEvent('drop', { dataTransfer: text });
    await expect(page.getByText('None of those files are PBO files')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const mixed = await page.evaluateHandle(() => { const data = new DataTransfer(); data.items.add(new File(['x'], 'notes.txt')); data.items.add(new File(['y'], 'kr_mixed_1.Altis.pbo')); return data; });
    await page.locator('.mission-files-page').dispatchEvent('drop', { dataTransfer: mixed });
    await expect(page.getByRole('dialog', { name: 'Upload only the PBO files?' })).toContainText('1 of the files you dropped is not a PBO. This file uploads: kr_mixed_1.Altis.pbo');
    await page.getByRole('dialog', { name: 'Upload only the PBO files?' }).getByRole('button', { name: 'Upload 1 file' }).click();
    await expect.poll(() => sent.filter(item => item.path === '/missions/upload').at(-1)?.body).toEqual(['kr_mixed_1.Altis.pbo']);
});

test('the phone layout lists files with an actions menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    const sent = await open(page, '/operations/missions');
    await expect(page.locator('.mr3')).toHaveCount(12);
    await page.getByRole('button', { name: 'Actions for PATCHINGTEST' }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect.poll(() => sent.map(item => `${item.method} ${item.path}`)).toContain('POST /missions/PATCHINGTEST.VR.pbo/archive');
});

test('the toolbar and table header stay stuck while the page scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 700 });
    await open(page, '/operations/missions?view=archived');
    await expect(names(page)).toHaveCount(14);
    const contentTop = Math.round((await page.getByTestId('header').boundingBox())?.height ?? 0);
    await page.locator('#main').hover();
    await page.mouse.wheel(0, 600);
    await expect(page.locator('.mission-files-page.is-scrolled')).toBeAttached();
    const toolbar = page.locator('.mtb');
    const head = page.locator('.tr.th');
    const toolbarBox = await toolbar.boundingBox();
    const headBox = await head.boundingBox();
    expect(Math.round(toolbarBox?.y ?? -1)).toBe(contentTop + 10);
    expect(Math.round(headBox?.y ?? -1)).toBe(contentTop + 62);
    expect(Math.round((toolbarBox?.y ?? 0) + (toolbarBox?.height ?? 0) + 12)).toBe(Math.round(headBox?.y ?? -1));
    await expect(toolbar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(toolbar).toHaveCSS('box-shadow', 'none');
    const stops = (await page.locator('.rows3').evaluate(element => getComputedStyle(element).maskImage)).match(/[\d.]+px/g)?.map(parseFloat) ?? [];
    expect(stops.length, `mask stops ${stops}`).toBe(2);
    expect(stops[1] - stops[0]).toBe(64);
    await page.getByRole('button', { name: 'Back to top' }).click();
    await expect.poll(() => page.evaluate(() => document.getElementById('main')?.scrollTop ?? window.scrollY)).toBe(0);
});

test('the AAR page embeds the replay and sends the token after the viewer is ready', async ({ page }) => {
    await page.route('https://aar.uk-sf.co.uk/**', route => route.fulfill({ contentType: 'text/html', body: `<body>waiting<script>addEventListener('message', e => { document.body.textContent = 'auth:' + e.data.type + ':' + e.data.token; }); parent.postMessage({ type: 'ocap-embed-ready' }, '*');</script></body>` }));
    await open(page, '/operations/aar?session=s-42');
    const frame = page.locator('iframe.aar');
    await expect(frame).toHaveAttribute('src', /^https:\/\/aar\.uk-sf\.co\.uk\/\?embed=1&session=s-42&embedReturn=/);
    await expect(page.frameLocator('iframe.aar').locator('body')).toHaveText('auth:ocap-embed-auth:embed-token');
});
