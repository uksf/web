const TOKEN = 'access_token';

export class Session {
    constructor(private readonly session: Storage, private readonly local: Storage) {}

    get token(): string | null { return this.session.getItem(TOKEN); }
    get hasToken(): boolean { return !!this.token || !!this.local.getItem(TOKEN); }
    get persistent(): boolean { return !!this.local.getItem(TOKEN); }
    set(token: string): void { this.session.setItem(TOKEN, token); }
    store(token: string, persistent: boolean): void {
        this.set(token);
        if (persistent) this.local.setItem(TOKEN, token);
        else this.local.removeItem(TOKEN);
    }
    restore(): void {
        const token = this.local.getItem(TOKEN);
        if (token && !this.token) this.set(token);
    }
    persist(): void {
        const token = this.token;
        if (token) this.local.setItem(TOKEN, token);
    }
    clear(): void {
        this.session.removeItem(TOKEN);
        this.local.removeItem(TOKEN);
    }
}

export function claims(token: string | null): Record<string, unknown> {
    if (!token) return {};
    try {
        const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')));
    } catch { return {}; }
}
