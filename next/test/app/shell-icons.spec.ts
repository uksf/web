import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { accounts, apiUrl, mockApi } from './mock-api';

const sections = ['home', 'units', 'operations', 'personnel', 'recruitment', 'command', 'admin', 'modpack', 'information'];

for (const width of [1440, 640]) {
    test(`the side bar draws one icon per section and the header names the member at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, { role: 'admin' });
        await page.goto('/home');
        const icons = page.getByTestId('side-nav').locator('svg');
        await expect(icons).toHaveCount(sections.length);
        expect(await icons.evaluateAll(all => all.map(icon => icon.getAttribute('data-icon')))).toEqual(sections);
        for (const box of await icons.evaluateAll(all => all.map(icon => { const { width: w, height: h } = icon.getBoundingClientRect(); return [w, h]; }))) expect(box).toEqual([24, 24]);
        expect(new Set(await icons.locator('path').evaluateAll(all => all.map(path => path.getAttribute('d')))).size).toBe(sections.length);
        const profile = page.getByRole('button', { name: 'Profile menu' });
        await expect(profile.locator('.app-initials')).toHaveText('JH');
        await expect(profile.locator('b')).toHaveText('SqnLdr.Hartley.J');
        expect(await profile.locator('b').evaluate(label => label.scrollWidth <= label.clientWidth)).toBe(true);
        const header = (await page.getByTestId('header').boundingBox())!;
        const button = (await profile.boundingBox())!;
        expect(button.x + button.width).toBeLessThanOrEqual(header.x + header.width);
        if (process.env.ICON_SHOTS) await page.screenshot({ path: `${process.env.ICON_SHOTS}/w${width}.png` });
        await profile.click();
        await expect(page.getByRole('menuitem', { name: /Sign out/ })).toBeVisible();
    });
}

test('phones show initials in the header and the new icons in the tab bar and More menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockApi(page, { role: 'member' });
    await page.goto('/home');
    const profile = page.getByRole('button', { name: 'Profile menu, SqnLdr.Hartley.J' });
    await expect(profile).toHaveText('JH');
    await expect(profile).toHaveCSS('border-radius', '10px');
    expect(await profile.evaluate(node => getComputedStyle(node).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    expect(await page.getByTestId('tab-bar').locator('svg').evaluateAll(all => all.map(icon => icon.getAttribute('data-icon')))).toEqual(['home', 'operations', 'personnel', 'modpack', 'more']);
    await page.getByRole('button', { name: 'More' }).click();
    const more = page.getByRole('navigation', { name: 'More sections' });
    expect(await more.locator('svg').evaluateAll(all => all.map(icon => icon.getAttribute('data-icon')))).toEqual(['units', 'information']);
    if (process.env.ICON_SHOTS) await page.screenshot({ path: `${process.env.ICON_SHOTS}/phone.png` });
});

const withAccount = (fields: object) => http.get(`${apiUrl}/accounts`, () => HttpResponse.json({ ...accounts.member, ...fields }));

for (const [displayName, firstname, lastname, shown] of [[' ', 'James', 'Hartley', 'James Hartley'], [undefined, undefined, undefined, 'Account']]) {
    test(`a member with no display name is shown as ${shown}`, async ({ page }) => {
        await mockApi(page, { role: 'member', extra: [withAccount({ displayName, firstname, lastname })] });
        await page.goto('/home');
        await expect(page.getByRole('button', { name: `Profile menu, ${shown}` }).locator('b')).toHaveText(shown!);
    });
}

const long = 'SqnLdr.Montgomerywellington.J';

for (const displayName of [long, 'SqnLdr.Montgomerywellington-Featherstonehaugh.J']) test(`${displayName} is shown in full where there is room`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, { role: 'member', extra: [withAccount({ displayName })] });
    await page.goto('/home');
    const label = page.getByRole('button', { name: `Profile menu, ${displayName}` }).locator('b');
    await expect(label).toHaveText(displayName);
    expect(await label.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
});

const compound = 'SqnLdr.Montgomerywellington-Featherstonehaugh.J';
const wideEnough = [
    { displayName: 'SqnLdr.Beswick.T', role: 'member', viewing: false, update: true, width: 640 },
    { displayName: 'SqnLdr.Hartley.J', role: 'member', viewing: false, update: true, width: 640 },
    { displayName: 'Rct.Hartley.J', role: 'applicant', viewing: false, update: true, width: 640 },
    { displayName: 'Rct.Hartley.J', role: 'applicant', viewing: false, update: true, width: 700 },
    { displayName: 'Mercer.T', role: 'applicant', viewing: false, update: true, width: 640 },
    { displayName: 'SqnLdr.Hartley.J', role: 'member', viewing: true, update: false, width: 640 },
    { displayName: long, role: 'member', viewing: false, update: false, width: 640 },
    { displayName: compound, role: 'member', viewing: false, update: false, width: 640 },
    { displayName: compound, role: 'member', viewing: false, update: false, width: 768 },
] as const;

for (const { displayName, role, viewing, update, width } of wideEnough) {
    test(`${displayName} keeps every letter at ${width}px${viewing ? ' while being viewed' : ''}${update ? ' with an update waiting' : ''}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const { hubs } = await mockApi(page, { role, claims: viewing ? { impersonator: 'admin-1' } : {}, extra: [http.get(`${apiUrl}/accounts`, () => HttpResponse.json({ ...accounts[role], displayName }))] });
        await page.goto('/home');
        const label = page.getByRole('button', { name: `Profile menu, ${displayName}` }).locator('b');
        await expect(label).toBeVisible();
        if (update) {
            await expect.poll(() => hubs.connected('utility')).toBe(true);
            hubs.send('utility', 'ReceiveFrontendUpdate', '13');
            await expect(page.getByRole('button', { name: 'New version' })).toBeVisible();
        }
        await page.evaluate(() => document.fonts.ready);
        const [shown, needed] = await label.evaluate(node => {
            const allocated = node.getBoundingClientRect().width;
            const copy = node.cloneNode(true) as HTMLElement;
            copy.style.cssText = 'position:absolute;width:max-content;overflow:visible';
            node.parentElement!.append(copy);
            const natural = copy.getBoundingClientRect().width;
            copy.remove();
            return [allocated, natural];
        });
        expect(shown).toBeGreaterThanOrEqual(needed);
    });
}

const headerParts = ['.img-logo', '.app-brand .t', '.qtag .qmi', '.qtag span', '.app-update', 'a.btn', 'a.btn + a.btn', '.app-bell > button', '.app-profile > button'];
const visitors = [
    { who: 'a guest', role: 'guest', fields: {}, viewing: false, shown: ['a.btn', 'a.btn + a.btn'] },
    { who: 'an applicant', role: 'applicant', fields: {}, viewing: false, shown: ['a.btn', '.app-bell > button', '.app-profile > button'] },
    { who: 'a member', role: 'member', fields: {}, viewing: false, shown: ['.app-bell > button', '.app-profile > button'] },
    { who: 'an admin viewing as an applicant', role: 'applicant', fields: {}, viewing: true, shown: ['.qtag .qmi', '.qtag span', '.app-bell > button', '.app-profile > button'] },
    { who: 'an admin viewing as a member', role: 'member', fields: {}, viewing: true, shown: ['.qtag .qmi', '.qtag span', '.app-bell > button', '.app-profile > button'] },
    { who: `an admin viewing as ${long}`, role: 'member', fields: { displayName: long }, viewing: true, shown: ['.qtag .qmi', '.qtag span', '.app-bell > button', '.app-profile > button'] },
    { who: `an admin viewing as ${compound}`, role: 'member', fields: { displayName: compound }, viewing: true, shown: ['.qtag .qmi', '.qtag span', '.app-bell > button', '.app-profile > button'] },
] as const;

for (const width of [320, 359, 360, 375, 390, 639, 640, 1440]) {
    for (const { who, role, fields, viewing, shown } of visitors) {
        for (const update of [false, true]) {
            test(`the header fits ${who} at ${width}px${update ? ' with an update waiting' : ''}`, async ({ page }) => {
                await page.setViewportSize({ width, height: 844 });
                const account = role === 'guest' ? [] : [http.get(`${apiUrl}/accounts`, () => HttpResponse.json({ ...accounts[role], ...fields }))];
                const { hubs } = await mockApi(page, { role, claims: viewing ? { impersonator: 'admin-1' } : {}, extra: account });
                await page.goto('/home');
                const header = page.getByTestId('header');
                await expect(header.locator(role === 'guest' ? 'a.btn' : '.app-profile > button').first()).toBeVisible();
                if (update) {
                    await expect.poll(() => hubs.connected('utility')).toBe(true);
                    hubs.send('utility', 'ReceiveFrontendUpdate', '13');
                    await expect(page.getByRole('button', { name: 'New version' })).toBeVisible();
                }
                const parts = await header.evaluate((node, selectors) => selectors.flatMap(selector => {
                    const part = node.querySelector(selector);
                    if (!part) return [];
                    const box = part.getBoundingClientRect();
                    const painted = box.width > 0 && box.top < part.parentElement!.getBoundingClientRect().bottom;
                    return painted ? [{ selector, left: box.left, right: box.right, width: box.width }] : [];
                }), headerParts);
                expect(parts.map(part => part.selector)).toEqual(expect.arrayContaining(['.img-logo', ...shown, ...(update ? ['.app-update'] : [])]));
                for (const [index, part] of parts.entries()) expect(part.right, `${part.selector} against ${parts[index + 1]?.selector ?? 'the edge'}`).toBeLessThanOrEqual((parts[index + 1]?.left ?? width) + 0.5);
                if (viewing) expect(parts.find(part => part.selector === '.qtag span')?.width).toBeGreaterThan(40);
                if (width === 390 && !update && role !== 'guest' && !viewing) expect(parts.map(part => part.selector)).toContain('.app-brand .t');
                if (process.env.ICON_SHOTS) await header.screenshot({ path: `${process.env.ICON_SHOTS}/h-${width}-${visitors.findIndex(visitor => visitor.who === who)}-${Number(update)}.png` });
                if (viewing) {
                    await page.getByRole('button', { name: 'Profile menu' }).click();
                    await expect(page.getByRole('menu').locator('b')).toHaveText(String({ ...accounts[role], ...fields }.displayName));
                }
            });
        }
    }
}
