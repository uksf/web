import type { Page, Request, Response } from '@playwright/test';

type PageDocument<T> = { findings: T[]; outdated: boolean; repeated: boolean; reloaded: boolean };

const dependencyFolder = /^\/node_modules\/\.vite\/(port-\d+\/)?deps\//;
const withoutHash = (url: string) => url.split('#')[0];

function outdatedDependency(response: Response): string | null {
    const { pathname } = new URL(response.url());
    return response.status() === 504 && dependencyFolder.test(pathname) ? pathname : null;
}

export function watchDocuments<T>(page: Page) {
    const newDocument = (): PageDocument<T> => ({ findings: [], outdated: false, repeated: false, reloaded: false });
    let current = newDocument();
    let arriving: { request: Request; document: PageDocument<T>; reload: boolean } | null = null;
    const documents = [current];
    const issuers = new WeakMap<Request, PageDocument<T>>();
    const issuerOf = (request: Request) => issuers.get(request) ?? current;
    const outdatedPaths = new Set<string>();

    page.on('request', request => {
        issuers.set(request, current);
        if (!request.isNavigationRequest() || request.frame() !== page.mainFrame()) return;
        arriving = { request, document: newDocument(), reload: withoutHash(request.url()) === withoutHash(page.url()) };
        documents.push(arriving.document);
        issuers.set(request, arriving.document);
    });
    page.on('requestfailed', request => {
        if (arriving?.request !== request) return;
        issuers.set(request, current);
        arriving = null;
    });
    page.on('framenavigated', frame => {
        if (!arriving || frame !== page.mainFrame() || withoutHash(frame.url()) !== withoutHash(arriving.request.url())) return;
        current.reloaded = arriving.reload;
        current = arriving.document;
        arriving = null;
    });
    page.on('response', response => {
        const path = outdatedDependency(response);
        if (!path) return;
        const issuer = issuerOf(response.request());
        if (outdatedPaths.has(path)) issuer.repeated = true;
        else issuer.outdated = true;
        outdatedPaths.add(path);
    });

    return {
        add(finding: T, request?: Request): { discardable: boolean } {
            const issuer = request ? issuerOf(request) : current;
            issuer.findings.push(finding);
            return { discardable: issuer.outdated && !issuer.repeated };
        },
        findings: () => documents.filter(item => !(item.outdated && item.reloaded && !item.repeated)).flatMap(item => item.findings)
    };
}
