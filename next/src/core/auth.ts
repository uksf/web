import { ApiClient } from './api';
import { permissionsFor, type Permission } from './permissions';
import { claims, Session } from './session';

export interface Account { id: string; membershipState: number; [key: string]: unknown }
export interface AuthState { account: Account | null; permissions: Permission[]; impersonated: boolean }
export interface PasskeyCredential { flowId: string; credential: Record<string, unknown> }
type TokenResponse = { token: string };
type Load = { generation: number; promise: Promise<void> };

const signedOut: AuthState = { account: null, permissions: ['UNLOGGED'], impersonated: false };
const failure = (error: string, statusCode: number) => ({ error, statusCode, detailCode: 0, validation: { reports: [] } });
const superseded = failure('The session changed before the account loaded', 0);
const noSession = failure('Not signed in', 401);
const statusOf = (error: unknown) => (error as { statusCode?: number })?.statusCode;

export class Auth {
    private state: AuthState = signedOut;
    private listeners = new Set<() => void>();
    private loading: Load | null = null;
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
    private switchTo(response: TokenResponse, persistent: boolean): void {
        this.generation++;
        this.session.store(response.token, persistent);
    }
    async login(email: string, password: string, stayLogged: boolean): Promise<void> {
        this.switchTo(await this.api.request<TokenResponse>('POST', '/auth/login', { email, password }), stayLogged);
    }
    async loginWithPasskey(passkey: PasskeyCredential, stayLogged: boolean): Promise<void> {
        this.switchTo(await this.api.request<TokenResponse>('POST', '/auth/passkey', passkey), stayLogged);
    }
    async resetPassword(code: string, email: string, password: string, stayLogged: boolean): Promise<void> {
        this.switchTo(await this.api.request<TokenResponse>('POST', `/auth/passwordReset/${encodeURIComponent(code)}`, { email, password }), stayLogged);
    }
    async impersonate(accountId: string): Promise<void> {
        const path = `/auth/impersonate?accountId=${encodeURIComponent(accountId)}`;
        this.switchTo(await this.api.request<TokenResponse>('GET', path), this.session.persistent);
        await this.loadAccount();
    }
    async stopImpersonating(): Promise<void> {
        this.switchTo(await this.api.request<TokenResponse>('POST', '/auth/impersonate/stop'), this.session.persistent);
        await this.loadAccount();
    }
    logout(): void {
        this.generation++;
        this.session.clear();
        this.publish(signedOut);
    }
    loadAccount(): Promise<void> {
        const generation = this.generation;
        if (this.loading?.generation === generation) return this.loading.promise;
        const load: Load = { generation, promise: this.fetchAccount(generation) };
        this.loading = load;
        const settle = () => { if (this.loading === load) this.loading = null; };
        load.promise.then(settle, settle);
        return load.promise;
    }
    refresh(): Promise<void> {
        const generation = this.generation;
        return this.loadAccount().catch(() => {
            if (generation === this.generation && !this.session.hasToken) this.publish(signedOut);
        });
    }
    private current(generation: number): void {
        if (generation !== this.generation) throw superseded;
    }
    private async fetchAccount(generation: number): Promise<void> {
        if (!this.session.hasToken) throw noSession;
        this.session.restore();
        try {
            const response = await this.api.request<TokenResponse>('GET', '/auth/refresh');
            this.current(generation);
            this.session.store(response.token, this.session.persistent);
        } catch (error) {
            this.current(generation);
            if (statusOf(error) === 0 || !this.session.hasToken) throw error;
        }
        const account = await this.api.request<Account>('GET', '/accounts');
        this.current(generation);
        const token = this.session.token;
        this.publish({ account, permissions: permissionsFor(account.membershipState, token), impersonated: !!claims(token).impersonator });
    }
}
