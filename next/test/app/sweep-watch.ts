import type { Page, Request, Response } from '@playwright/test';
import { watchDocuments } from '../page-documents';
import type { Finding } from './sweep-known';

export type ExpectedFailure = { url: string; reason: string };

const localHosts = ['127.0.0.1', 'localhost'];
const pageAssets = ['image', 'stylesheet', 'font', 'script', 'media'];

function aarFrameRefusedBecauseLocalOriginIsNotInFrameAncestors(pageUrl: string, text: string): boolean {
    return localHosts.includes(new URL(pageUrl).hostname) && text.startsWith("Framing 'https://aar.uk-sf.co.uk/' violates") && text.includes('frame-ancestors');
}

function responseProblem(response: Response): string | null {
    if (response.status() >= 400) return `HTTP ${response.status()}`;
    const kind = response.request().resourceType();
    if (pageAssets.includes(kind) && (response.headers()['content-type'] ?? '').startsWith('text/html')) return `HTML page served for ${kind}`;
    return null;
}

export function watchPage(page: Page, expected: ExpectedFailure[]): () => Finding[] {
    const documents = watchDocuments<Finding>(page);
    const fail = (request: Request, reason: string) => {
        if (expected.some(item => item.url === request.url() && item.reason === reason)) return;
        documents.add({ invariant: 'request', selector: `${request.method()} ${new URL(request.url()).pathname}`, value: 0, detail: `${request.method()} ${request.url()} failed: ${reason}` }, request);
    };
    const logged = (text: string) => documents.add({ invariant: 'console', selector: text.slice(0, 80), value: 0, detail: text });
    page.on('response', response => {
        const reason = responseProblem(response);
        if (reason) fail(response.request(), reason);
    });
    page.on('requestfailed', request => fail(request, request.failure()?.errorText ?? 'unknown error'));
    page.on('console', message => {
        if (message.type() !== 'error' || message.text().startsWith('Failed to load resource')) return;
        if (!aarFrameRefusedBecauseLocalOriginIsNotInFrameAncestors(page.url(), message.text())) logged(message.text());
    });
    page.on('pageerror', error => logged(error.message));
    return documents.findings;
}
