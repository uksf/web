import { ApiClient } from './api';
import { permissionsFor, type Permission } from './permissions';
import { claims, Session } from './session';

export interface Account { id: string; membershipState: number; [key: string]: unknown }
export interface AuthState { account: Account | null; permissions: Permission[]; impersonated: boolean }
export interface PasskeyCredential { flowId: string; credential: Record<string, unknown> }
type TokenResponse = { token: string };

export class Auth {
    private state: AuthState = { account: null, permissions: ['UNLOGGED'], impersonated: false };
    private listeners = new Set<() => void>();
    private refreshPromise: Promise<void> | null = null;
    private generation = 0;

    constructor(readonly api: ApiClient, readonly session: Session) {}
    getSnapshot = (): AuthState => this.state;
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };
    private publish(state: AuthState): void {
        this.state = state;
        for (const listener of this.listeners) listener();
    }
    private save(response: TokenResponse, persistent: boolean): void {
        this.session.set(response.token);
        if (persistent) this.session.persist();
    }
    async login(email: string, password: string, stayLogged: boolean): Promise<void> {
        this.save(await this.api.request<TokenResponse>('POST', '/auth/login', { email, password }), stayLogged);
    }
    async loginWithPasskey(passkey: PasskeyCredential, stayLogged: boolean): Promise<void> {
        this.save(await this.api.request<TokenResponse>('POST', '/auth/passkey', passkey), stayLogged);
    }
    async impersonate(accountId: string): Promise<void> {
        this.save(await this.api.request<TokenResponse>('GET', `/auth/impersonate?accountId=${encodeURIComponent(accountId)}`), true);
        await this.refresh();
    }
    async resetPassword(code: string, email: string, password: string, stayLogged: boolean): Promise<void> {
        this.save(await this.api.request<TokenResponse>('POST', `/auth/passwordReset/${encodeURIComponent(code)}`, { email, password }), stayLogged);
    }
    async stopImpersonating(): Promise<void> {
        this.save(await this.api.request<TokenResponse>('POST', '/auth/impersonate/stop'), true);
        await this.refresh();
    }
    logout(): void {
        this.generation++;
        this.session.clear();
        this.publish({ account: null, permissions: ['UNLOGGED'], impersonated: false });
    }
    refresh(): Promise<void> {
        if (!this.refreshPromise) this.refreshPromise = this.doRefresh().finally(() => { this.refreshPromise = null; });
        return this.refreshPromise;
    }
    private async doRefresh(): Promise<void> {
        if (!this.session.hasToken) {
            this.publish({ account: null, permissions: ['UNLOGGED'], impersonated: false });
            return;
        }
        const generation = this.generation;
        this.session.restore();
        try {
            const response = await this.api.request<TokenResponse>('GET', '/auth/refresh');
            if (generation !== this.generation) return;
            this.save(response, this.session.persistent);
        } catch (error) {
            if ((error as { statusCode?: number }).statusCode === 0 || generation !== this.generation) return;
            if (!this.session.hasToken) return;
        }
        try {
            const account = await this.api.request<Account>('GET', '/accounts');
            if (generation !== this.generation) return;
            this.publish({ account, permissions: permissionsFor(account.membershipState, this.session.token), impersonated: !!claims(this.session.token).impersonator });
        } catch (error) {
            if ((error as { statusCode?: number }).statusCode === 0 || generation !== this.generation) return;
            if (!this.session.hasToken) this.publish({ account: null, permissions: ['UNLOGGED'], impersonated: false });
        }
    }
}
