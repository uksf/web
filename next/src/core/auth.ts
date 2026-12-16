import { ApiClient } from './api';
import { permissionsFor, type Permission } from './permissions';
import { claims, Session, type StoredToken } from './session';

export interface Account { id: string; membershipState: number; [key: string]: unknown }
export interface AuthState { account: Account | null; permissions: Permission[]; impersonated: boolean }
export interface PasskeyCredential { flowId: string; credential: Record<string, unknown> }
type TokenResponse = { token: string };
type Refresh = { generation: number; promise: Promise<void>; trailing?: Promise<void> };

const signedOut: AuthState = { account: null, permissions: ['UNLOGGED'], impersonated: false };
const statusOf = (error: unknown) => (error as { statusCode?: number })?.statusCode;
const abandoned = () => new Promise<never>(() => {});

export class Auth {
    private state: AuthState = signedOut;
    private listeners = new Set<() => void>();
    private refreshing: Refresh | null = null;
    private current = 0;

    constructor(readonly api: ApiClient, readonly session: Session, private readonly expired: () => void = () => {}) {}
    get generation(): number { return this.current; }
    getSnapshot = (): AuthState => this.state;
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };
    private publish(state: AuthState): void {
        this.state = state;
        for (const listener of this.listeners) listener();
    }
    login(email: string, password: string, stayLogged: boolean): Promise<void> {
        return this.transition(() => this.api.request<TokenResponse>('POST', '/auth/login', { email, password }), stayLogged);
    }
    loginWithPasskey(passkey: PasskeyCredential, stayLogged: boolean): Promise<void> {
        return this.transition(() => this.api.request<TokenResponse>('POST', '/auth/passkey', passkey), stayLogged);
    }
    resetPassword(code: string, email: string, password: string, stayLogged: boolean): Promise<void> {
        const path = `/auth/passwordReset/${encodeURIComponent(code)}`;
        return this.transition(() => this.api.request<TokenResponse>('POST', path, { email, password }), stayLogged);
    }
    impersonate(accountId: string): Promise<void> {
        const path = `/auth/impersonate?accountId=${encodeURIComponent(accountId)}`;
        return this.transition(() => this.api.request<TokenResponse>('GET', path), this.session.persistent);
    }
    stopImpersonating(): Promise<void> {
        return this.transition(() => this.api.request<TokenResponse>('POST', '/auth/impersonate/stop'), this.session.persistent);
    }
    logout(): void {
        this.current++;
        this.session.clear();
        this.publish(signedOut);
    }
    refresh(): Promise<void> {
        const generation = this.current;
        const running = this.refreshing;
        if (running?.generation === generation) {
            return running.trailing ??= running.promise.then(() => generation === this.current ? this.refresh() : undefined);
        }
        const stored = this.session.stored();
        if (!stored) return Promise.resolve();
        const entry: Refresh = {
            generation,
            promise: this.verify(generation, stored).then(() => undefined, error => this.refreshFailed(generation, stored, error)).finally(() => {
                if (this.refreshing === entry) this.refreshing = null;
            })
        };
        this.refreshing = entry;
        return entry.promise;
    }
    private refreshFailed(generation: number, stored: StoredToken, error: unknown): void {
        if (generation !== this.current || statusOf(error) !== 401) return;
        if (stored.persistent) this.session.release(stored.token);
        this.logout();
        this.expired();
    }
    private async transition(obtain: () => Promise<TokenResponse>, persistent: boolean): Promise<void> {
        const generation = ++this.current;
        try {
            const { token } = await obtain();
            if (generation === this.current && await this.verify(generation, { token, persistent })) return;
        } catch (error) {
            if (generation === this.current) throw error;
        }
        return abandoned();
    }
    private async verify(generation: number, candidate: StoredToken): Promise<boolean> {
        const { token } = await this.api.request<TokenResponse>('GET', '/auth/refresh', undefined, { bearer: candidate.token });
        if (generation !== this.current) return false;
        const account = await this.api.request<Account>('GET', '/accounts', undefined, { bearer: token });
        if (generation !== this.current) return false;
        this.session.commit(token, candidate.persistent);
        this.publish({ account, permissions: permissionsFor(account.membershipState, token), impersonated: !!claims(token).impersonator });
        return true;
    }
}
