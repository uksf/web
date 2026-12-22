const secretNames = 'code|token|access_token|refresh_token|id_token|reset|password|authorization|secret|validation';
const secretName = new RegExp(`^(${secretNames})$`, 'i');
const secretPair = new RegExp(`([?&](?:${secretNames})=)[^\\s&#"']+`, 'gi');
const secretPath = /(\/passwordReset\/)[^\s/?#"']+/gi;
const bearer = /Bearer\s+\S+/gi;
const jwt = /eyJ[A-Za-z0-9_-]{10,}(\.[A-Za-z0-9_-]+){0,2}/g;
const mayHoldSecret = /VariableItem|password|passcode|token|secret|[?&](code|validation|reset)=/i;
const halfPairs = /[\ud800-\udfff]/gu;

export function clipText(value: string, max: number): string {
    return value.slice(0, max).replace(halfPairs, '');
}

export function safeRoute(href: string): string {
    const url = new URL(href, 'http://localhost');
    for (const key of [...url.searchParams.keys()]) {
        if (secretName.test(key)) url.searchParams.delete(key);
    }
    const search = url.searchParams.toString();
    return clipText(`${url.pathname.replace(secretPath, '$1[redacted]')}${search ? `?${search}` : ''}`, 500);
}

export function redact(value: string): string {
    return clipText(value.replace(bearer, 'Bearer [redacted]').replace(jwt, '[redacted]').replace(secretPair, '$1[redacted]').replace(secretPath, '$1[redacted]'), 300);
}

export function secretMark(text: string): true | undefined {
    return mayHoldSecret.test(text) || undefined;
}

function secretField(node: Element): boolean {
    if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) return false;
    const name = `${node.name} ${node.id} ${node.getAttribute('autocomplete') ?? ''}`.toLowerCase();
    return node.type === 'password' || /token|password|secret|code/.test(name);
}

export function secretNode(node: Element): boolean {
    return node.closest('[data-feedback-secret]') !== null || secretField(node);
}
