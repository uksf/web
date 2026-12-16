import { holdSession, inSessionLock } from './session-lock';

const TOKEN = 'access_token';
const PERSISTENT = 'access_persistent';
const OWNER = 'access_owner';
const RECORD = 'access_session';
const REVISION = 'access_revision';

export type StoredToken = { token: string; persistent: boolean; owner: string; revision: string };
type Shared = { token: string; owner: string; revision: string };

export const legacyOwner = (token: string) => `legacy:${token}`;
export { holdSession };

let swapDepth = 0;
let nested: string | null | undefined;

export class Session {
    constructor(private readonly session: Storage, private readonly local: Storage) {}

    get token(): string | null { return this.session.getItem(TOKEN); }
    get persistent(): boolean { return this.session.getItem(PERSISTENT) === 'true'; }

    adopt(): void {
        const own = this.token;
        const shared = this.visible();
        if (!own || this.session.getItem(PERSISTENT) !== null || !shared || own !== shared.token) return;
        this.session.setItem(PERSISTENT, 'true');
        this.session.setItem(OWNER, shared.owner);
        this.session.setItem(REVISION, shared.revision);
    }

    stored(): StoredToken | null {
        this.adopt();
        const shared = this.visible();
        const own = this.token;
        if (own && shared && own === shared.token && this.session.getItem(OWNER) === shared.owner) this.session.setItem(REVISION, shared.revision);
        if (own) return { token: own, persistent: this.persistent, owner: this.session.getItem(OWNER) ?? '', revision: this.session.getItem(REVISION) ?? '' };
        if (!shared) return null;
        return { token: shared.token, persistent: true, owner: shared.owner, revision: shared.revision };
    }

    claim(token: string, persistent: boolean): boolean {
        const owner = crypto.randomUUID();
        const revision = crypto.randomUUID();
        this.write(token, persistent, owner, revision);
        if (persistent) this.commit(null, { token, owner, revision });
        return true;
    }

    keep(token: string, candidate: StoredToken): boolean {
        return this.replace(token, candidate, candidate.owner);
    }

    advance(token: string, candidate: StoredToken): boolean {
        const seen = this.authoritative();
        const owner = this.continues(seen, candidate) && !this.revoked(seen) ? crypto.randomUUID() : candidate.owner;
        return this.replace(token, candidate, owner);
    }

    clear(forgotten?: StoredToken): void {
        const token = forgotten?.token || this.token || '';
        const persistent = forgotten ? forgotten.persistent : this.persistent;
        const owner = forgotten?.owner || this.session.getItem(OWNER) || '';
        const revision = forgotten?.revision || this.session.getItem(REVISION) || '';
        if (persistent && owner && token) this.markRevoked(token, owner, revision);
        this.session.removeItem(TOKEN);
        this.session.removeItem(PERSISTENT);
        this.session.removeItem(OWNER);
        this.session.removeItem(REVISION);
        if (!persistent || !owner) return;
        const release = () => this.releaseIfCurrent(token, owner, revision);
        if (inSessionLock()) release();
        else void holdSession(undefined, release).catch(() => undefined);
    }

    set(token: string): void { this.session.setItem(TOKEN, token); }

    private replace(token: string, candidate: StoredToken, owner: string): boolean {
        const seen = this.authoritative();
        const establishing = !this.owns(candidate);
        if (establishing && swapDepth === 0 && this.continues(seen, candidate) && this.revoked(seen)) return false;
        if (!this.continues(seen, candidate)) {
            if (establishing) return false;
            this.write(token, candidate.persistent, candidate.owner, candidate.revision);
            return true;
        }
        const revision = crypto.randomUUID();
        const next = { token, owner, revision };
        if (!this.commit(seen.revision, next)) {
            if (establishing) return false;
            this.write(token, candidate.persistent, candidate.owner, candidate.revision);
            return true;
        }
        this.write(token, true, owner, revision);
        return true;
    }

    private owns(candidate: StoredToken): boolean {
        return !!this.token && (this.session.getItem(OWNER) ?? '') === candidate.owner;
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

    private visible(): Shared | null {
        const recorded = this.recorded();
        if (recorded && !this.revoked(recorded)) return recorded;
        const mirror = this.mirrored();
        if (mirror && !this.revoked(mirror)) return mirror;
        return null;
    }

    private markRevoked(token: string, owner: string, revision: string): void {
        this.local.setItem(`access_revoked:${owner}:${revision}`, token);
        this.local.setItem(`access_revoked_mirror:${owner}:${token}`, revision);
    }

    private revoked(shared: Shared): boolean {
        if (this.local.getItem(`access_revoked:${shared.owner}:${shared.revision}`) === shared.token) return true;
        return shared.revision.startsWith('legacy:') && this.local.getItem(`access_revoked_mirror:${shared.owner}:${shared.token}`) !== null;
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
