const secretName = /^(code|token|access_token|refresh_token|id_token|reset|password|authorization|secret)$/i;
const bearer = /Bearer\s+\S+/gi;
const jwt = /eyJ[A-Za-z0-9_-]{10,}/g;

export function safeRoute(href: string): string {
    const url = new URL(href, 'http://localhost');
    for (const key of [...url.searchParams.keys()]) {
        if (secretName.test(key)) url.searchParams.delete(key);
    }
    const search = url.searchParams.toString();
    return `${url.pathname}${search ? `?${search}` : ''}`.slice(0, 500);
}

export function redact(value: string): string {
    return value.replace(bearer, 'Bearer [redacted]').replace(jwt, '[redacted]').slice(0, 300);
}

export function secretField(node: Element): boolean {
    if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) return false;
    const type = node.type.toLowerCase();
    const name = `${node.name} ${node.id} ${node.getAttribute('autocomplete') ?? ''}`.toLowerCase();
    return type === 'password' || /token|password|secret|code/.test(name);
}
