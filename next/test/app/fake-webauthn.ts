import type { Page } from '@playwright/test';
import { http, HttpResponse } from 'msw';
import { accounts, apiUrl, token } from './mock-api';

type Fake = { immediate?: boolean; conditional: boolean; getError?: string; createCapability: boolean; holdConditional?: boolean; holdModal?: boolean };

export async function fakeWebAuthn(page: Page, fake: Fake) {
    await page.addInitScript((options: Fake) => {
        const bytes = (text: string) => new TextEncoder().encode(text).buffer;
        const log: Record<string, unknown>[] = [];
        (window as unknown as { webauthn: typeof log }).webauthn = log;
        class FakeCredential {}
        Object.assign(FakeCredential, {
            isConditionalMediationAvailable: () => options.holdConditional
                ? new Promise(resolve => { (window as unknown as { releaseConditional: typeof resolve }).releaseConditional = resolve; })
                : Promise.resolve(options.conditional),
            getClientCapabilities: async () => ({ conditionalCreate: options.createCapability, immediateGet: !!options.immediate }),
            signalUnknownCredential: async (value: unknown) => { log.push({ signal: value }); }
        });
        Object.defineProperty(window, 'PublicKeyCredential', { value: FakeCredential, configurable: true });
        Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
            get: (request: CredentialRequestOptions & { uiMode?: string }) => {
                log.push({ get: request.uiMode ?? request.mediation ?? 'modal' });
                if (request.mediation !== 'conditional' && options.getError) return Promise.reject(new DOMException('cancelled', options.getError));
                const credential = { id: 'cred-1', rawId: bytes('cred-1'), type: 'public-key', response: { clientDataJSON: bytes('c'), authenticatorData: bytes('a'), signature: bytes('s'), userHandle: null }, getClientExtensionResults: () => ({}) };
                return new Promise((resolve, reject) => {
                    if (request.signal?.aborted) { reject(new DOMException('aborted', 'AbortError')); return; }
                    request.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
                    if (request.mediation !== 'conditional' && options.holdModal) {
                        (window as unknown as { releasePasskey: () => void }).releasePasskey = () => resolve(credential);
                        return;
                    }
                    if (request.mediation === 'conditional' && !options.conditional) return;
                    resolve(credential);
                });
            },
            create: async (request: CredentialCreationOptions & { mediation?: string }) => {
                log.push({ create: request.mediation });
                return { id: 'new-1', rawId: bytes('new-1'), type: 'public-key', response: { clientDataJSON: bytes('c'), attestationObject: bytes('o'), getTransports: () => ['internal', 'carrier-pigeon'] }, getClientExtensionResults: () => ({}) };
            }
        } });
    }, fake);
}

export const signedIn = () => http.get(`${apiUrl}/accounts`, () => HttpResponse.json(accounts.member));
export const refreshed = () => http.get(`${apiUrl}/auth/refresh`, () => HttpResponse.json({ token: token('member') }));
export const options = () => http.post(`${apiUrl}/auth/passkey/options`, () => HttpResponse.json({ flowId: 'flow-1', options: { challenge: 'Y2hhbGxlbmdl', allowCredentials: [] } }));
export const creationOptions = (path: string) => http.post(`${apiUrl}${path}`, () => HttpResponse.json({ flowId: 'flow-9', options: { challenge: 'Y2hhbGxlbmdl', user: { id: 'dXNlcg', name: 'james', displayName: 'James Hartley' }, rp: { name: 'UKSF' }, pubKeyCredParams: [] } }));
