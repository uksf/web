import { expect, type Page } from '@playwright/test';

type SeenFetch = { url: string; credentials?: string };

const script = `(() => {
    const original = window.fetch.bind(window);
    const seen = [];
    window.__fetches = seen;
    window.fetch = (input, init) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        seen.push({ url, credentials: init && init.credentials });
        return original(input, init);
    };
})()`;

export async function recordFetches(page: Page): Promise<void> {
    await page.addInitScript(script);
}

export async function recordFetchesNow(page: Page): Promise<void> {
    await page.evaluate(script);
}

export async function fetches(page: Page): Promise<SeenFetch[]> {
    return page.evaluate(() => (window as unknown as { __fetches?: SeenFetch[] }).__fetches ?? []);
}

export async function expectSteamStartAcceptsBindingCookie(page: Page, apiUrl: string, only = true): Promise<void> {
    const seen = await fetches(page);
    const start = seen.filter(item => item.url === `${apiUrl}/steamconnection/start`);
    expect(start.map(item => `${item.url} credentials=${item.credentials ?? 'omit'}`), 'steam start must include credentials so the browser accepts the binding cookie').toEqual([
        `${apiUrl}/steamconnection/start credentials=include`
    ]);
    if (!only) return;
    const credentialed = seen.filter(item => item.url.startsWith(apiUrl) && !item.url.includes('/steamconnection/start') && item.credentials === 'include');
    expect(credentialed.map(item => item.url), 'only the steam start may include credentials').toEqual([]);
    const others = seen.filter(item => item.url.startsWith(apiUrl) && !item.url.includes('/steamconnection/start'));
    expect(others.length, `expected other API fetches besides steam start, saw ${seen.map(item => item.url).join(', ')}`).toBeGreaterThan(0);
}
