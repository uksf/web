import { expect } from '@playwright/test';

type Held = { url: string; auth: string; resolve: (response: Response) => void; reject: (error: Error) => void };

export class HeldFetch {
    pending: Held[] = [];
    fetch = ((input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((resolve, reject) => {
        const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? '';
        const entry = { url: String(input), auth, resolve, reject };
        this.pending.push(entry);
        const signal = init?.signal;
        if (!signal) return;
        const abort = () => {
            const error = new Error('The operation was aborted');
            error.name = 'AbortError';
            this.pending = this.pending.filter(item => item !== entry);
            reject(error);
        };
        if (signal.aborted) abort();
        else signal.addEventListener('abort', abort, { once: true });
    })) as typeof fetch;

    private find(path: string, token?: string): Held | undefined {
        return this.pending.find(entry => entry.url.includes(path) && (token === undefined || entry.auth === `Bearer ${token}`));
    }
    async next(path: string, token?: string): Promise<Held> {
        await expect.poll(() => this.find(path, token)?.auth, { message: `request ${path} ${token ?? ''}` }).toBeDefined();
        const entry = this.find(path, token)!;
        this.pending.splice(this.pending.indexOf(entry), 1);
        return entry;
    }
    async reply(path: string, body: unknown, status = 200, token?: string): Promise<void> {
        (await this.next(path, token)).resolve(new Response(JSON.stringify(body), { status }));
    }
}

const role = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
export function roleToken(roles: string[], extra: object = {}): string {
    return `x.${btoa(JSON.stringify({ [role]: roles, ...extra })).replace(/=/g, '')}.x`;
}
