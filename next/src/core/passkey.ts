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

export async function getPasskeyAssertion(api: ApiClient, credentials: CredentialsContainer = navigator.credentials, mediation?: CredentialMediationRequirement, signal?: AbortSignal): Promise<PasskeyCredential> {
    const { flowId, options } = await api.request<{ flowId: string; options: RequestOptions }>('POST', '/auth/passkey/options', {});
    const credential = await credentials.get({
        mediation, signal,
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
