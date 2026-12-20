import { expect, test, type Page, type Response } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { awaitingApi } from './awaiting-api';

type Credentials = { email: string; password: string };
type MissionDto = { mission: { title: string; scheduledTime: string; status: number; launchedAt?: string | null } };

function credentials(): Credentials {
    const file = process.env.E2E_ACCOUNT_FILE;
    if (!file) throw new Error('Set E2E_ACCOUNT_FILE to a JSON file holding the devLocal member account email and password');
    return JSON.parse(readFileSync(file, 'utf8')) as Credentials;
}

const isGet = (response: Response, pattern: RegExp) => response.request().method() === 'GET' && pattern.test(new URL(response.url()).pathname);

function watch(page: Page) {
    const errors: string[] = [];
    const missions: Promise<MissionDto[]>[] = [];
    const statuses = new Map<string, number>();
    page.on('console', message => { if (message.type() === 'error' && !message.text().includes('404')) errors.push(`console: ${message.text()}`); });
    page.on('pageerror', error => errors.push(`page error: ${error.message}`));
    page.on('response', response => {
        const path = new URL(response.url()).pathname;
        statuses.set(`${response.request().method()} ${path}`, response.status());
        if (isGet(response, /^\/campaigns\/[^/]+\/missions$/)) missions.push(response.json() as Promise<MissionDto[]>);
        if (response.status() >= 400 && !awaitingApi(response)) errors.push(`${response.request().method()} ${path} ${response.status()}`);
    });
    return { errors, missions, statuses };
}

function nextTitle(dtos: MissionDto[], now: number): string | null {
    const missions = dtos.map(dto => dto.mission).sort((a, b) => Date.parse(a.scheduledTime) - Date.parse(b.scheduledTime));
    const live = missions.find(mission => mission.status === 0 && mission.launchedAt);
    return (live ?? missions.find(mission => mission.status === 0 && Date.parse(mission.scheduledTime) >= now))?.title ?? null;
}

test('a devLocal member signs in and Home shows the next main op, the week ahead and the community cards from the API', async ({ page }) => {
    test.setTimeout(120_000);
    const account = credentials();
    const seen = watch(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(account.email);
    await page.locator('#password').locator('..').click();
    await page.keyboard.type(account.password);
    const campaigns = page.waitForResponse(response => isGet(response, /^\/campaigns$/));
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
    expect((await campaigns).status()).toBe(200);
    await page.getByTestId('week').waitFor();
    await page.waitForLoadState('networkidle');

    const title = nextTitle((await Promise.all(seen.missions)).flat(), Date.now());
    const hero = page.getByTestId('hero');
    if (title) await expect(hero.locator('h1')).toHaveText(title);
    else await expect(hero.locator('.k')).toHaveText('No main op scheduled · Your local time');

    await expect(page.getByTestId('week').locator('.tl')).toHaveCount(7);
    await expect(page.getByTestId('week').locator('.tl.today')).toHaveCount(1);
    await expect(page.getByTestId('action-needed')).toHaveCount(0);
    await expect(page.getByTestId('funding')).toHaveCount(seen.statuses.get('GET /funding') === 200 ? 1 : 0);
    await expect(page.getByTestId('discord').getByRole('link', { name: 'Open' })).toHaveAttribute('href', 'https://discord.uk-sf.co.uk');
    await expect(page.getByTestId('teamspeak').getByRole('link', { name: 'Join' })).toHaveAttribute('href', 'ts3server://uk-sf.co.uk');
    expect(seen.errors).toEqual([]);

    await page.getByRole('button', { name: 'Profile menu' }).click();
    await page.getByRole('menuitem', { name: /Sign out/ }).click();
    await expect(page).toHaveURL(/\/login$/);
});
