import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const defaultVendorDir = fileURLToPath(new URL('./vendor/', import.meta.url));
export const runtimePath = '/__design-runtime/';

const cdnFiles = {
    'https://unpkg.com/react@18.3.1/umd/react.production.min.js': 'react.production.min.js',
    'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js': 'react-dom.production.min.js',
    'https://unpkg.com/@babel/standalone@7.29.0/babel.min.js': 'babel.min.js',
};

async function readVendor(vendorDir: string) {
    const files = Object.values(cdnFiles);
    const bodies = await Promise.all(files.map(async name => {
        const path = `${vendorDir.replace(/\/?$/, '/')}${name}`;
        try {
            return await readFile(path);
        } catch (error) {
            throw new Error(`design runtime asset ${path} is missing or unreadable: ${(error as Error).message}`);
        }
    }));
    return new Map(files.map((name, index) => [name, bodies[index]]));
}

export async function useDesignRuntime(page: Page, origin: string, vendorDir = defaultVendorDir) {
    const vendor = await readVendor(vendorDir);
    let fail: (error: Error) => void = () => {};
    const failed = new Promise<never>((_, reject) => { fail = reject; });
    failed.catch(() => {});
    const seenOutdated = new Set<string>();
    const outdatedDep = (url: string) => {
        try {
            return new URL(url).pathname.startsWith('/node_modules/.vite/deps/');
        } catch {
            return false;
        }
    };
    const reloadAbort = (url: string, reason: string) => reason === 'net::ERR_ABORTED' && (seenOutdated.size > 0 || outdatedDep(url));
    page.on('requestfailed', request => {
        if (request.resourceType() !== 'script') return;
        const reason = request.failure()?.errorText ?? 'unknown error';
        if (reloadAbort(request.url(), reason)) return;
        fail(new Error(`board script ${request.url()} failed to load: ${reason}`));
    });
    page.on('response', response => {
        if (response.request().resourceType() !== 'script' || response.status() < 400) return;
        const url = response.url();
        if (response.status() === 504 && outdatedDep(url) && !seenOutdated.has(url)) {
            seenOutdated.add(url);
            return;
        }
        fail(new Error(`board script ${url} failed to load: HTTP ${response.status()}`));
    });
    page.on('console', message => {
        if (message.type() === 'error' && message.location().url.endsWith('/support.js')) fail(new Error(`design runtime reported an error: ${message.text()}`));
    });
    page.on('pageerror', error => fail(new Error(`board script threw on ${page.url()}: ${error.message}`)));
    await page.route(/unpkg\.com/, route => {
        fail(new Error(`design runtime requested ${route.request().url()} from unpkg.com; add the file to ${vendorDir} and to cdnFiles in test/design-runtime.ts`));
        return route.abort();
    });
    await page.route(`${origin}${runtimePath}*`, route => {
        const name = new URL(route.request().url()).pathname.slice(runtimePath.length);
        const body = vendor.get(name);
        if (!body) return route.fulfill({ status: 404, body: `unknown design runtime asset ${name}` });
        return route.fulfill({ contentType: 'text/javascript', body });
    });
    await page.route('**/support.js', async route => {
        const path = `.${decodeURIComponent(new URL(route.request().url()).pathname)}`;
        let body: string;
        try {
            body = (await readFile(path, 'utf8')).replaceAll('{ src: url, integrity: sri }', '{ src: url }');
        } catch (error) {
            fail(new Error(`design runtime could not read ${path}: ${(error as Error).message}`));
            return route.abort();
        }
        for (const [url, name] of Object.entries(cdnFiles)) body = body.replaceAll(url, `${origin}${runtimePath}${name}`);
        await route.fulfill({ contentType: 'text/javascript', body });
    });
    return { failed };
}
