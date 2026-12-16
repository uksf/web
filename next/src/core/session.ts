const TOKEN = 'access_token';
const PERSISTENT = 'access_persistent';

export type StoredToken = { token: string; persistent: boolean };

export class Session {
    constructor(private readonly session: Storage, private readonly local: Storage) {}

    get token(): string | null { return this.session.getItem(TOKEN); }
    get persistent(): boolean { return this.session.getItem(PERSISTENT) === 'true'; }
    stored(): StoredToken | null {
        const own = this.token;
        if (own) return { token: own, persistent: this.persistent };
        const shared = this.local.getItem(TOKEN);
        return shared ? { token: shared, persistent: true } : null;
    }
    commit(token: string, persistent: boolean): void {
        if (!persistent) this.releaseOwn();
        this.session.setItem(TOKEN, token);
        this.session.setItem(PERSISTENT, String(persistent));
        if (persistent) this.local.setItem(TOKEN, token);
    }
    set(token: string): void { this.session.setItem(TOKEN, token); }
    persist(): void {
        const token = this.token;
        if (token) this.commit(token, true);
    }
    release(token: string): void {
        if (this.local.getItem(TOKEN) === token) this.local.removeItem(TOKEN);
    }
    clear(): void {
        this.releaseOwn();
        this.session.removeItem(TOKEN);
        this.session.removeItem(PERSISTENT);
    }
    private releaseOwn(): void {
        const token = this.token;
        if (token && this.persistent) this.release(token);
    }
}

export function claims(token: string | null): Record<string, unknown> {
    if (!token) return {};
    try {
        const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')));
    } catch { return {}; }
}
