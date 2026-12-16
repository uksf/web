const TOKEN = 'access_token';
const PERSISTENT = 'access_persistent';
const OWNER = 'access_owner';
const RECORD = 'access_session';
const LOCK = 'uksf-session';

export type StoredToken = { token: string; persistent: boolean; owner: string };
type Shared = { token: string; owner: string };

export const legacyOwner = (token: string) => `legacy:${token}`;

let depth = 0;

export function holdSession(run: () => void): Promise<void> {
    if (depth > 0) {
        run();
        return Promise.resolve();
    }
    const locks = globalThis.navigator?.locks;
    if (!locks) {
        depth++;
        try { run(); } finally { depth--; }
        return Promise.resolve();
    }
    return locks.request(LOCK, () => {
        depth++;
        try { run(); } finally { depth--; }
    }).then(() => undefined);
}

export class Session {
    constructor(private readonly session: Storage, private readonly local: Storage) {}

    get token(): string | null { return this.session.getItem(TOKEN); }
    get persistent(): boolean { return this.session.getItem(PERSISTENT) === 'true'; }

    adopt(): void {
        const own = this.token;
        const shared = this.readShared();
        if (!own || this.session.getItem(PERSISTENT) !== null || !shared || own !== shared.token) return;
        this.session.setItem(PERSISTENT, 'true');
        this.session.setItem(OWNER, shared.owner);
    }

    stored(): StoredToken | null {
        this.adopt();
        const own = this.token;
        if (own) return { token: own, persistent: this.persistent, owner: this.session.getItem(OWNER) ?? '' };
        const shared = this.readShared();
        if (!shared) return null;
        return { token: shared.token, persistent: true, owner: shared.owner };
    }

    claim(token: string, persistent: boolean): void {
        const owner = crypto.randomUUID();
        this.write(token, persistent, owner);
        if (!persistent) return;
        this.writeShared({ token, owner });
    }

    keep(token: string, candidate: StoredToken): void {
        this.write(token, candidate.persistent, candidate.owner);
        if (!candidate.persistent || !candidate.owner) return;
        const current = this.readShared();
        if (!current || current.owner !== candidate.owner) return;
        this.writeShared({ token, owner: current.owner });
    }

    advance(token: string, candidate: StoredToken): void {
        const current = !candidate.persistent || !candidate.owner ? null : this.readShared();
        if (!current || current.owner !== candidate.owner) {
            this.write(token, candidate.persistent, candidate.owner);
            return;
        }
        const owner = crypto.randomUUID();
        this.write(token, true, owner);
        this.writeShared({ token, owner });
    }

    releaseOwned(owner: string): void {
        const current = this.readShared();
        if (!owner || !current || current.owner !== owner) return;
        this.writeShared(null);
    }

    clear(): void {
        const owner = this.session.getItem(OWNER);
        if (this.persistent && owner) this.releaseOwned(owner);
        this.session.removeItem(TOKEN);
        this.session.removeItem(PERSISTENT);
        this.session.removeItem(OWNER);
    }

    set(token: string): void { this.session.setItem(TOKEN, token); }

    private readShared(): Shared | null {
        const token = this.local.getItem(TOKEN);
        const owner = token ? (this.local.getItem(OWNER) ?? legacyOwner(token)) : null;
        const recorded = this.recorded();
        if (recorded && token === recorded.token && owner === recorded.owner) return recorded;
        if (token && owner) return { token, owner };
        return recorded;
    }

    private recorded(): Shared | null {
        const raw = this.local.getItem(RECORD);
        if (!raw) return null;
        try {
            const parsed = JSON.parse(raw) as Shared;
            if (parsed && typeof parsed.token === 'string' && parsed.token && typeof parsed.owner === 'string' && parsed.owner) return parsed;
        } catch { return null; }
        return null;
    }

    private writeShared(record: Shared | null): void {
        if (!record) {
            this.local.removeItem(RECORD);
            this.local.removeItem(TOKEN);
            this.local.removeItem(OWNER);
            return;
        }
        const encoded = JSON.stringify(record);
        this.local.setItem(RECORD, encoded);
        this.local.setItem(TOKEN, record.token);
        this.local.setItem(OWNER, record.owner);
        if (this.local.getItem(RECORD) === encoded) return;
        const current = this.recorded();
        if (!current) {
            this.local.removeItem(TOKEN);
            this.local.removeItem(OWNER);
            return;
        }
        this.local.setItem(TOKEN, current.token);
        this.local.setItem(OWNER, current.owner);
    }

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
