const TOKEN = 'access_token';
const PERSISTENT = 'access_persistent';

export type StoredToken = { token: string; persistent: boolean };

export class Session {
    private written: string | null = null;

    constructor(private readonly session: Storage, private readonly local: Storage) {}

    get token(): string | null { return this.session.getItem(TOKEN); }
    get persistent(): boolean { return this.session.getItem(PERSISTENT) === 'true'; }

    stored(): StoredToken | null {
        const own = this.token;
        const flag = this.session.getItem(PERSISTENT);
        if (own && flag === 'false') return { token: own, persistent: false };
        const shared = this.local.getItem(TOKEN);
        if (own && flag === null && own !== shared) {
            this.session.setItem(PERSISTENT, 'false');
            return { token: own, persistent: false };
        }
        if (!shared) return null;
        if (own) this.write(shared, true);
        return { token: shared, persistent: true };
    }

    claim(token: string, persistent: boolean): void {
        this.write(token, persistent);
        if (!persistent) return;
        this.local.setItem(TOKEN, token);
        this.written = token;
    }

    swap(sent: StoredToken, token: string): boolean {
        if (!sent.persistent) {
            this.write(token, false);
            return true;
        }
        if (this.local.getItem(TOKEN) !== sent.token) return false;
        this.local.setItem(TOKEN, token);
        this.written = token;
        this.write(token, true);
        return true;
    }

    clear(forgotten?: StoredToken): void {
        const token = forgotten ? forgotten.token : this.token;
        const persistent = forgotten ? forgotten.persistent : this.persistent;
        this.session.removeItem(TOKEN);
        this.session.removeItem(PERSISTENT);
        if (persistent && token && this.local.getItem(TOKEN) === token) this.local.removeItem(TOKEN);
    }

    watches(key: string | null): boolean {
        return this.persistent && (key === null || key === TOKEN);
    }

    follow(removed: boolean): string | null {
        if (removed && this.written !== null && this.local.getItem(TOKEN) === this.written) this.local.removeItem(TOKEN);
        const shared = this.local.getItem(TOKEN);
        if (shared) this.session.setItem(TOKEN, shared);
        return shared;
    }

    set(token: string): void { this.session.setItem(TOKEN, token); }

    private write(token: string, persistent: boolean): void {
        this.session.setItem(TOKEN, token);
        this.session.setItem(PERSISTENT, String(persistent));
    }
}

export function claims(token: string | null): Record<string, unknown> {
    if (!token) return {};
    try {
        const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')));
    } catch { return {}; }
}
