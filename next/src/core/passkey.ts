import type { ApiClient } from './api';
import type { PasskeyCredential } from './auth';

type Descriptor = Omit<PublicKeyCredentialDescriptor, 'id'> & { id: string };
type RequestOptions = Omit<PublicKeyCredentialRequestOptions, 'challenge' | 'allowCredentials'> & { challenge: string; allowCredentials?: Descriptor[] };

function decode(value: string): ArrayBuffer {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
    return Uint8Array.from(atob(base64), character => character.charCodeAt(0)).buffer;
}

function encode(value: ArrayBuffer | null): string | null {
    if (!value) return null;
    return btoa(Array.from(new Uint8Array(value), byte => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export type PasskeyPrompt = 'modal' | 'immediate' | 'conditional';

const promptOptions = {
    modal: {},
    immediate: { uiMode: 'immediate' },
    conditional: { mediation: 'conditional' }
} satisfies Record<PasskeyPrompt, CredentialRequestOptions & { uiMode?: 'immediate' }>;

export async function getPasskeyAssertion(api: ApiClient, credentials: CredentialsContainer = navigator.credentials, prompt: PasskeyPrompt = 'modal', signal?: AbortSignal): Promise<PasskeyCredential> {
    const { flowId, options } = await api.request<{ flowId: string; options: RequestOptions }>('POST', '/auth/passkey/options', {}, { signal, handleForbidden: false });
    const credential = await credentials.get({
        ...promptOptions[prompt], signal,
        publicKey: { ...options, challenge: decode(options.challenge), allowCredentials: options.allowCredentials?.map(item => ({ ...item, id: decode(item.id) })) }
    }) as PublicKeyCredential;
    const response = credential.response as AuthenticatorAssertionResponse;
    return {
        flowId,
        credential: {
            id: credential.id, rawId: encode(credential.rawId), type: credential.type,
            response: { clientDataJSON: encode(response.clientDataJSON), authenticatorData: encode(response.authenticatorData), signature: encode(response.signature), userHandle: encode(response.userHandle) },
            clientExtensionResults: credential.getClientExtensionResults?.() ?? {}
        }
    };
}

type CreationOptions = Omit<PublicKeyCredentialCreationOptions, 'challenge' | 'user' | 'excludeCredentials'> & { challenge: string; user: Omit<PublicKeyCredentialUserEntity, 'id'> & { id: string }; excludeCredentials?: Descriptor[] };
type LevelThree = { isConditionalMediationAvailable?: () => Promise<boolean>; getClientCapabilities?: () => Promise<Record<string, boolean>>; signalUnknownCredential?: (options: { rpId: string; credentialId: string }) => Promise<void> };

const knownTransports = ['usb', 'nfc', 'ble', 'smart-card', 'hybrid', 'internal'];

function publicKeyCredential(): LevelThree | null {
    return typeof window !== 'undefined' && window.PublicKeyCredential && navigator.credentials ? window.PublicKeyCredential as unknown as LevelThree : null;
}

export function isPasskeyCancelled(error: unknown): boolean {
    return error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError');
}

export async function conditionalMediationAvailable(): Promise<boolean> {
    const api = publicKeyCredential();
    return !!api?.isConditionalMediationAvailable && await api.isConditionalMediationAvailable();
}

const devicePasskeyKey = 'device_has_passkey';

export function rememberDevicePasskey(): void {
    try {
        window.localStorage.setItem(devicePasskeyKey, 'true');
    } catch {
        return;
    }
}

export function forgetDevicePasskey(): void {
    window.localStorage.removeItem(devicePasskeyKey);
}

export async function openingPrompt(): Promise<PasskeyPrompt> {
    const api = publicKeyCredential();
    if (!api) return 'conditional';
    if (window.localStorage.getItem(devicePasskeyKey)) return 'modal';
    if (!navigator.userActivation?.isActive) return 'conditional';
    const capabilities = await api.getClientCapabilities?.().catch(() => null);
    return capabilities?.['immediateGet'] ? 'immediate' : 'conditional';
}

export function signalUnknownCredential(credentialId: string): void {
    void publicKeyCredential()?.signalUnknownCredential?.({ rpId: window.location.hostname, credentialId }).catch(() => undefined);
}

export async function createPasskey(api: ApiClient, optionsPath: string, body: object, mediation?: CredentialMediationRequirement): Promise<PasskeyCredential> {
    const { flowId, options } = await api.request<{ flowId: string; options: CreationOptions }>('POST', optionsPath, body);
    const request = {
        mediation,
        publicKey: { ...options, challenge: decode(options.challenge), user: { ...options.user, id: decode(options.user.id) }, excludeCredentials: (options.excludeCredentials ?? []).map(item => ({ ...item, id: decode(item.id) })) }
    } as CredentialCreationOptions;
    const credential = await navigator.credentials.create(request) as PublicKeyCredential;
    const response = credential.response as AuthenticatorAttestationResponse;
    return {
        flowId,
        credential: {
            id: credential.id, rawId: encode(credential.rawId), type: credential.type,
            response: { clientDataJSON: encode(response.clientDataJSON), attestationObject: encode(response.attestationObject), transports: (response.getTransports?.() ?? []).filter(transport => knownTransports.includes(transport)) },
            clientExtensionResults: credential.getClientExtensionResults?.() ?? {}
        }
    };
}

export async function upgradeAfterPasswordSignIn(api: ApiClient): Promise<void> {
    try {
        const capabilities = await publicKeyCredential()?.getClientCapabilities?.();
        if (!capabilities?.['conditionalCreate']) return;
        const { passkeys } = await api.request<{ passkeys: unknown[] }>('GET', '/passkeys');
        if (passkeys.length > 0) return;
        await api.request('POST', '/passkeys', await createPasskey(api, '/passkeys/options/automatic', {}, 'conditional'));
        rememberDevicePasskey();
    } catch {
        return;
    }
}
