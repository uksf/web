const TOKEN = 'access_token';
const PERSISTENT = 'access_persistent';
const OWNER = 'access_owner';
const RECORD = 'access_session';
const REVISION = 'access_revision';
const LOCK = 'uksf-session';

export type StoredToken = { token: string; persistent: boolean; owner: string; revision: string };
type Shared = { token: string; owner: string; revision: string };

export const legacyOwner = (token: string) => `legacy:${token}`;

let depth = 0;
let swapDepth = 0;
let nested: string | null | undefined;

function aborted(): Error {
    const error = new Error('The operation was aborted');
    error.name = 'AbortError';
    return error;
}

export function holdSession(signal: AbortSignal | undefined, run: () => void): Promise<void> {
    if (signal?.aborted) return Promise.reject(aborted());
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
    const callback = () => {
        if (signal?.aborted) return;
        depth++;
        try { run(); } finally { depth--; }
    };
    const requested = signal ? locks.request(LOCK, { signal }, callback) : locks.request(LOCK, callback);
    return requested.then(() => undefined);
}

export class Session {
    constructor(private readonly session: Storage, private readonly local: Storage) {}

    get token(): string | null { return this.session.getItem(TOKEN); }
    get persistent(): boolean { return this.session.getItem(PERSISTENT) === 'true'; }

    adopt(): void {
        const own = this.token;
        const shared = this.authoritative();
        if (!own || this.session.getItem(PERSISTENT) !== null || !shared || own !== shared.token) return;
        this.session.setItem(PERSISTENT, 'true');
        this.session.setItem(OWNER, shared.owner);
        this.session.setItem(REVISION, shared.revision);
    }

    stored(): StoredToken | null {
        this.adopt();
        const shared = this.authoritative();
        const own = this.token;
        if (own && shared && own === shared.token && this.session.getItem(OWNER) === shared.owner) this.session.setItem(REVISION, shared.revision);
        if (own) return { token: own, persistent: this.persistent, owner: this.session.getItem(OWNER) ?? '', revision: this.session.getItem(REVISION) ?? '' };
        if (!shared) return null;
        return { token: shared.token, persistent: true, owner: shared.owner, revision: shared.revision };
    }

    claim(token: string, persistent: boolean): void {
        const owner = crypto.randomUUID();
        const revision = crypto.randomUUID();
        this.write(token, persistent, owner, revision);
        if (persistent) this.commit(null, { token, owner, revision });
    }

    keep(token: string, candidate: StoredToken): void {
        this.replace(token, candidate, candidate.owner);
    }

    advance(token: string, candidate: StoredToken): void {
        const seen = this.authoritative();
        this.replace(token, candidate, this.continues(seen, candidate) ? crypto.randomUUID() : candidate.owner);
    }

    clear(): void {
        const token = this.token ?? '';
        const persistent = this.persistent;
        const owner = this.session.getItem(OWNER) ?? '';
        const revision = this.session.getItem(REVISION) ?? '';
        this.session.removeItem(TOKEN);
        this.session.removeItem(PERSISTENT);
        this.session.removeItem(OWNER);
        this.session.removeItem(REVISION);
        if (!persistent || !owner) return;
        const release = () => this.releaseIfCurrent(token, owner, revision);
        if (depth > 0 || !globalThis.navigator?.locks) release();
        else void holdSession(undefined, release);
    }

    set(token: string): void { this.session.setItem(TOKEN, token); }

    private replace(token: string, candidate: StoredToken, owner: string): void {
        const seen = this.authoritative();
        const revision = crypto.randomUUID();
        const next = { token, owner, revision };
        if (!this.continues(seen, candidate) || !this.commit(seen?.revision ?? '', next)) {
            this.write(token, candidate.persistent, candidate.owner, candidate.revision);
            return;
        }
        this.write(token, true, owner, revision);
    }

    private continues(seen: Shared | null, candidate: StoredToken): seen is Shared {
        if (!seen || !candidate.persistent || !candidate.owner || seen.owner !== candidate.owner) return false;
        return !candidate.revision || seen.revision === candidate.revision;
    }

    private releaseIfCurrent(token: string, owner: string, revision: string): void {
        const mirrorToken = this.local.getItem(TOKEN);
        const mirrorOwner = mirrorToken ? (this.local.getItem(OWNER) ?? legacyOwner(mirrorToken)) : null;
        if ((mirrorOwner && mirrorOwner !== owner) || (mirrorToken && mirrorToken !== token)) return;
        const seen = this.authoritative();
        if (!seen || seen.owner !== owner || seen.token !== token || (revision && seen.revision !== revision)) return;
        this.commit(seen.revision, null);
    }

    private authoritative(): Shared | null {
        return this.recorded() ?? this.mirrored();
    }

    private mirrored(): Shared | null {
        const token = this.local.getItem(TOKEN);
        if (!token) return null;
        const owner = this.local.getItem(OWNER) ?? legacyOwner(token);
        return { token, owner, revision: `legacy:${owner}:${token}` };
    }

    private recorded(): Shared | null {
        return this.sharedFrom(this.local.getItem(RECORD));
    }

    private commit(expected: string | null, next: Shared | null): boolean {
        const encoded = next ? JSON.stringify(next) : null;
        if (swapDepth > 0) {
            nested = encoded;
            this.applyShared(next);
            return this.local.getItem(RECORD) === encoded;
        }
        swapDepth++;
        nested = undefined;
        try {
            const opened = this.local.getItem(RECORD);
            if (nested !== undefined) return false;
            const seen = this.sharedFrom(opened) ?? this.mirrored();
            if (expected !== null && (seen?.revision ?? '') !== expected) return false;
            this.applyShared(next);
            if (nested !== undefined && nested !== encoded) {
                this.applyShared(this.sharedFrom(nested));
                return false;
            }
            if (this.local.getItem(RECORD) !== encoded) {
                this.restoreMirrors();
                return false;
            }
            return true;
        } finally {
            swapDepth--;
        }
    }

    private sharedFrom(raw: string | null): Shared | null {
        if (!raw) return null;
        try {
            const parsed = JSON.parse(raw) as Partial<Shared>;
            if (!parsed || typeof parsed.token !== 'string' || !parsed.token || typeof parsed.owner !== 'string' || !parsed.owner) return null;
            const revision = typeof parsed.revision === 'string' && parsed.revision ? parsed.revision : `legacy:${parsed.owner}:${parsed.token}`;
            return { token: parsed.token, owner: parsed.owner, revision };
        } catch { return null; }
    }

    private applyShared(next: Shared | null): void {
        if (!next) {
            this.local.removeItem(RECORD);
            this.local.removeItem(TOKEN);
            this.local.removeItem(OWNER);
            return;
        }
        const encoded = JSON.stringify(next);
        this.local.setItem(RECORD, encoded);
        if (nested !== undefined && nested !== encoded) return;
        this.local.setItem(TOKEN, next.token);
        this.local.setItem(OWNER, next.owner);
    }

    private restoreMirrors(): void {
        const current = this.recorded() ?? this.mirrored();
        if (!current) {
            this.local.removeItem(TOKEN);
            this.local.removeItem(OWNER);
            return;
        }
        this.local.setItem(TOKEN, current.token);
        this.local.setItem(OWNER, current.owner);
    }

    private write(token: string, persistent: boolean, owner: string, revision: string): void {
        this.session.setItem(TOKEN, token);
        this.session.setItem(PERSISTENT, String(persistent));
        if (owner) this.session.setItem(OWNER, owner);
        if (revision) this.session.setItem(REVISION, revision);
    }
}

export function claims(token: string | null): Record<string, unknown> {
    if (!token) return {};
    try {
        const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')));
    } catch { return {}; }
}
