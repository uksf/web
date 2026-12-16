import { expect, test } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { horizontalOverflow } from './control-audit';
import { apiUrl, mockApi, token } from './mock-api';

const railLabels = (page: import('@playwright/test').Page) => page.getByTestId('side-nav').getByRole('link').allInnerTexts();

test('the side bar shows the sections each permission allows', async ({ browser }) => {
    const expected = {
        guest: ['Home', 'About', 'Application'],
        applicant: ['Home', 'Units', 'Application', 'Modpack'],
        member: ['Home', 'Units', 'Operations', 'Personnel', 'Modpack', 'Information'],
        admin: ['Home', 'Units', 'Operations', 'Personnel', 'Recruitment', 'Command', 'Admin', 'Modpack', 'Information']
    } as const;
    for (const [role, labels] of Object.entries(expected)) {
        const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
        await mockApi(page, { role: role as keyof typeof expected });
        await page.goto('/home');
        await expect(page.getByTestId('side-nav')).toBeVisible();
        expect((await railLabels(page)).map(label => label.split('\n').pop())).toEqual(labels);
        await page.close();
    }
});

test('guards redirect like the Angular guards', async ({ page }) => {
    await mockApi(page, { role: 'member' });
    const cases: [string, string][] = [['/admin/audit', '/home'], ['/command/requests', '/home'], ['/operations/servers', '/operations/aar'], ['/operations', '/operations/campaigns'], ['/personnel/activity', '/personnel/loas'], ['/information/rules', '/information'], ['/units/roster', '/personnel/roster'], ['/login', '/home'], ['/nowhere', '/home'], ['/', '/home']];
    for (const [from, to] of cases) {
        await page.goto(from);
        await expect(page, from).toHaveURL(new RegExp(`${to}$`));
    }
    await page.goto('/units/orbat');
    await expect(page).toHaveURL(/\/units\/orbat$/);
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.getByText(/is not yet connected/)).toHaveCount(0);
});

test('a guest is sent to sign in and returned to the page after signing in', async ({ page }) => {
    const member = { id: 'member-1', membershipState: 2, displayName: 'SqnLdr.Hartley.J', firstname: 'James', lastname: 'Hartley' };
    await mockApi(page, { role: 'guest', extra: [
        http.get(`${apiUrl}/auth/refresh`, () => HttpResponse.json({ token: token('member') })),
        http.get(`${apiUrl}/accounts`, () => HttpResponse.json(member))
    ] });
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel('Email Address').fill('james.hartley@example.com');
    await page.locator('#password').locator('..').click();
    await page.keyboard.type('secret-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole('button', { name: 'Profile menu' })).toHaveText('JH');
    expect(await page.evaluate(() => window.localStorage.getItem('access_token'))).toBe(token('member'));
});

test('the reset deep link opens the set password form', async ({ page }) => {
    await mockApi(page, { role: 'guest' });
    await page.goto('/login?reset=abc');
    await expect(page.getByRole('heading', { name: 'Set a new password' })).toBeVisible();
});

test('a session restores on reload and signs out', async ({ page }) => {
    await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await page.reload();
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await expect(page.getByRole('menu')).toContainText('james.hartley@example.com');
    await page.getByRole('menuitem', { name: /Sign out/ }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => window.localStorage.getItem('access_token'))).toBeNull();
    await expect(page.getByRole('link', { name: 'Apply', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveCount(0);
});

test('stop viewing as calls the API and ends impersonation', async ({ page }) => {
    const { calls } = await mockApi(page, { role: 'member', claims: { impersonator: 'admin-1' } });
    await page.goto('/home');
    await expect(page.getByText('Viewing as SqnLdr.Hartley.J')).toBeVisible();
    await page.getByRole('button', { name: 'Profile menu' }).click();
    await expect(page.getByRole('menu')).toContainText('Viewed by SqnLdr.Hartley.J');
    await page.getByRole('menuitem', { name: /Stop viewing as James/ }).click();
    await expect(page.getByText('Viewing as SqnLdr.Hartley.J')).toHaveCount(0);
    expect(calls).toContain('POST /auth/impersonate/stop');
    await expect(page.getByTestId('side-nav')).toContainText('Admin');
});

test('a 401 signs out to the login page and a 403 shows the permission message', async ({ page }) => {
    await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/discord/online`, () => new HttpResponse(null, { status: 403 }))] });
    await page.goto('/home');
    await expect(page.getByRole('dialog')).toContainText('You do not have the permissions needed to view this page');
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await mockApi(page, { role: 'member', extra: [http.get(`${apiUrl}/teamspeak/onlineAccounts`, () => new HttpResponse(null, { status: 401 }))] });
    await page.goto('/personnel/loas');
    await page.goto('/home');
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => window.localStorage.getItem('auth_redirect_url'))).toBe('/home');
});

test('a new frontend version shows the update banner', async ({ page }) => {
    const { hubs } = await mockApi(page, { role: 'member' });
    await page.goto('/home');
    await expect.poll(() => hubs.connected('utility')).toBe(true);
    await expect(page.getByRole('button', { name: /New version/ })).toHaveCount(0);
    hubs.send('utility', 'ReceiveFrontendUpdate', '13');
    await expect(page.getByRole('button', { name: /New version/ })).toBeVisible();
});

const overflowRoles = ['guest', 'member'] as const;
const overflowWidths = [320, 375, 639, 640, 768, 1023, 1024, 1279, 1280, 1440, 1920];
const overflowPaths = ['/home', '/login', '/information/about'];

test('no page overflows horizontally from 320 to 1920', async ({ page }) => {
    test.setTimeout(overflowRoles.length * overflowWidths.length * overflowPaths.length * 3000);
    for (const role of overflowRoles) {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await mockApi(page, { role });
        for (const width of overflowWidths) {
            await page.setViewportSize({ width, height: 900 });
            for (const path of overflowPaths) {
                await page.goto(path);
                await page.locator('#main').waitFor();
                expect(await horizontalOverflow(page), `${role} ${path} at ${width}`).toBeLessThanOrEqual(0);
            }
        }
    }
});
