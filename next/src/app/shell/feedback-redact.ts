const navigationKeys = new Set(['page', 'size', 'sort', 'dir', 'group', 'view', 'levels', 'events', 'step', 'line', 'log', 'build', 'version', 'server', 'unit', 'card', 'folder', 'document', 'edit', 'source']);
const navigationValue = /^[\w,. -]{0,31}$/;
const queryPair = /([?&][^\s=&#"'/?]+=)[^\s&#"']*/g;
const tokenPath = /(\/(?:passwordReset|steamconnection\/(?:challenge|success\/application|success))\/)[^\s/?#"']+/gi;
const opaqueSegment = /(?<=\/)[\w%=-]{32,}/g;
const bearer = /Bearer\s+\S+/gi;
const jwt = /eyJ[A-Za-z0-9_-]{10,}(\.[A-Za-z0-9_-]+){0,2}/g;
const halfPairs = /[\ud800-\udfff]/gu;

export function clipText(value: string, max: number): string {
    return value.slice(0, max).replace(halfPairs, '');
}

export function redactPaths(value: string): string {
    return value.replace(tokenPath, '$1[redacted]').replace(opaqueSegment, '[redacted]');
}

export function safeRoute(href: string): string {
    const url = new URL(href, 'http://localhost');
    for (const [key, value] of [...url.searchParams]) {
        if (!navigationKeys.has(key) || !navigationValue.test(value)) url.searchParams.delete(key);
    }
    const search = url.searchParams.toString();
    return clipText(`${redactPaths(url.pathname)}${search ? `?${search}` : ''}`, 500);
}

export function redact(value: string): string {
    return clipText(redactPaths(value.replace(bearer, 'Bearer [redacted]').replace(jwt, '[redacted]').replace(queryPair, '$1[redacted]')), 300);
}

function secretField(node: Element): boolean {
    if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) return false;
    const name = `${node.name} ${node.id} ${node.getAttribute('autocomplete') ?? ''}`.toLowerCase();
    return node.type === 'password' || /token|password|secret|code/.test(name);
}

export function secretNode(node: Element): boolean {
    return node.closest('[data-feedback-secret]') !== null || secretField(node);
}
