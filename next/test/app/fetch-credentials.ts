import { expect, type Page } from '@playwright/test';

type SeenFetch = { url: string; credentials?: string };

const recorded = new WeakMap<Page, SeenFetch[]>();

function wrapFetch(): void {
    const original = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const record = (window as unknown as { __recordFetch?: (entry: SeenFetch) => Promise<void> }).__recordFetch;
        void record?.({ url, credentials: init?.credentials });
        return original(input, init);
    };
}

async function bind(page: Page): Promise<SeenFetch[]> {
    const seen: SeenFetch[] = [];
    recorded.set(page, seen);
    await page.exposeBinding('__recordFetch', (_source, entry: SeenFetch) => {
        seen.push(entry);
    });
    return seen;
}

export async function recordFetches(page: Page): Promise<void> {
    await bind(page);
    await page.addInitScript(wrapFetch);
}

export async function recordFetchesNow(page: Page): Promise<void> {
    await bind(page);
    await page.evaluate(wrapFetch);
}

export async function expectSteamStartAcceptsBindingCookie(page: Page, apiUrl: string, only = true): Promise<void> {
    const seen = recorded.get(page);
    if (!seen) throw new Error('recordFetches was not called, so the steam start credentials were not recorded');
    const startLabel = `${apiUrl}/steamconnection/start credentials=include`;
    await expect.poll(() => seen.filter(item => item.url === `${apiUrl}/steamconnection/start`).map(item => `${item.url} credentials=${item.credentials ?? 'omit'}`), {
        message: 'steam start must include credentials so the browser accepts the binding cookie'
    }).toEqual([startLabel]);
    if (!only) return;
    await expect.poll(() => {
        const others = seen.filter(item => item.url.startsWith(apiUrl) && !item.url.includes('/steamconnection/start') && !item.url.includes('/hub/'));
        const credentialed = others.filter(item => item.credentials === 'include').map(item => item.url);
        if (credentialed.length) return `credentialed ${credentialed.join(', ')}`;
        return others.length > 0 ? 'only-steam' : `waiting ${seen.map(item => item.url).join(', ') || 'no fetches'}`;
    }, {
        message: 'only the steam start may include credentials, and other API fetches must happen'
    }).toBe('only-steam');
}
