const TOKEN = 'access_token';
const PERSISTENT = 'access_persistent';
const OWNER = 'access_owner';

export type StoredToken = { token: string; persistent: boolean; owner: string };

export const legacyOwner = (token: string) => `legacy:${token}`;

export class Session {
    constructor(private readonly session: Storage, private readonly local: Storage) {}

    get token(): string | null { return this.session.getItem(TOKEN); }
    get persistent(): boolean { return this.session.getItem(PERSISTENT) === 'true'; }

    private sharedOwner(): string | null {
        const shared = this.local.getItem(TOKEN);
        if (!shared) return null;
        return this.local.getItem(OWNER) ?? legacyOwner(shared);
    }

    adopt(): void {
        const own = this.token;
        const shared = this.local.getItem(TOKEN);
        if (!own || this.session.getItem(PERSISTENT) !== null || own !== shared) return;
        const owner = this.local.getItem(OWNER) ?? legacyOwner(own);
        this.session.setItem(PERSISTENT, 'true');
        this.session.setItem(OWNER, owner);
        if (!this.local.getItem(OWNER)) this.local.setItem(OWNER, owner);
    }

    stored(): StoredToken | null {
        this.adopt();
        const own = this.token;
        if (own) return { token: own, persistent: this.persistent, owner: this.session.getItem(OWNER) ?? '' };
        const shared = this.local.getItem(TOKEN);
        if (!shared) return null;
        return { token: shared, persistent: true, owner: this.local.getItem(OWNER) ?? legacyOwner(shared) };
    }

    claim(token: string, persistent: boolean): void {
        const owner = crypto.randomUUID();
        this.write(token, persistent, owner);
        if (!persistent) return;
        this.local.setItem(TOKEN, token);
        this.local.setItem(OWNER, owner);
    }

    keep(token: string, candidate: StoredToken): void {
        this.write(token, candidate.persistent, candidate.owner);
        if (!candidate.persistent || !candidate.owner || this.sharedOwner() !== candidate.owner) return;
        this.local.setItem(TOKEN, token);
        if (!this.local.getItem(OWNER)) this.local.setItem(OWNER, candidate.owner);
    }

    advance(token: string, candidate: StoredToken): void {
        if (!candidate.persistent || !candidate.owner || this.sharedOwner() !== candidate.owner) {
            this.write(token, candidate.persistent, candidate.owner);
            return;
        }
        const owner = crypto.randomUUID();
        this.write(token, true, owner);
        this.local.setItem(TOKEN, token);
        this.local.setItem(OWNER, owner);
    }

    releaseOwned(owner: string): void {
        if (!owner || this.sharedOwner() !== owner) return;
        this.local.removeItem(TOKEN);
        this.local.removeItem(OWNER);
    }

    clear(): void {
        const owner = this.session.getItem(OWNER);
        if (this.persistent && owner) this.releaseOwned(owner);
        this.session.removeItem(TOKEN);
        this.session.removeItem(PERSISTENT);
        this.session.removeItem(OWNER);
    }

    set(token: string): void { this.session.setItem(TOKEN, token); }

    private write(token: string, persistent: boolean, owner: string): void {
        this.session.setItem(TOKEN, token);
        this.session.setItem(PERSISTENT, String(persistent));
        if (owner) this.session.setItem(OWNER, owner);
    }
}

export function claims(token: string | null): Record<string, unknown> {
    if (!token) return {};
    try {
        const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')));
    } catch { return {}; }
}
