import { ApiClient } from './api';
import { permissionsFor, type Permission } from './permissions';
import { claims, holdSession, Session, type StoredToken } from './session';

export interface Account { id: string; membershipState: number; [key: string]: unknown }
export interface AuthState { account: Account | null; permissions: Permission[]; impersonated: boolean }
export interface PasskeyCredential { flowId: string; credential: Record<string, unknown> }
type TokenResponse = { token: string };
type Listener = () => void;

const signedOut: AuthState = { account: null, permissions: ['UNLOGGED'], impersonated: false };
const recovery = 'Your account was created, but sign-in did not finish. Sign in with the same email.';
const requestBoundMs = 20_000;

export function isAbort(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError';
}

function abortError(): Error {
    const error = new Error('The operation was aborted');
    error.name = 'AbortError';
    return error;
}

function statusOf(error: unknown): number | undefined {
    return typeof error === 'object' && error !== null && typeof (error as { statusCode?: unknown }).statusCode === 'number' ? (error as { statusCode: number }).statusCode : undefined;
}

export class Auth {
    private state: AuthState = signedOut;
    private listeners = new Set<Listener>();
    private chain: Promise<void> = Promise.resolve();
    private queued = false;
    private active: AbortController | null = null;
    private refreshing: { promise: Promise<void> } | null = null;
    private later: Promise<void> | null = null;
    private laterLife = -1;
    private userDepth = 0;
    private epochValue = 0;
    private life = 0;
    private ended = false;

    constructor(readonly api: ApiClient, readonly session: Session, private readonly expired: () => void = () => {}) {}

    get epoch(): number { return this.epochValue; }
    getSnapshot = (): AuthState => this.state;
    subscribe = (listener: Listener): (() => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    refresh(): Promise<void> {
        if (this.refreshing || this.userDepth > 0) {
            if (this.later && this.laterLife === this.life) return this.later;
            const life = this.life;
            this.laterLife = life;
            return this.later = this.after(life, this.refreshing?.promise ?? this.chain);
        }
        return this.startRefresh();
    }

    private after(life: number, settled: Promise<void>): Promise<void> {
        return settled.then(() => this.follow(life), () => this.follow(life));
    }

    private bearer(): StoredToken | null {
        if (this.ended && !this.session.token) return null;
        return this.session.stored();
    }

    login(email: string, password: string, stayLogged: boolean, signal?: AbortSignal): Promise<void> {
        return this.userTurn(signal, turn => this.sign(turn, () => this.api.request<TokenResponse>('POST', '/auth/login', { email, password }, { signal: turn }), stayLogged, true));
    }

    loginWithPasskey(passkey: PasskeyCredential, stayLogged: boolean, signal?: AbortSignal): Promise<void> {
        return this.userTurn(signal, turn => this.sign(turn, () => this.api.request<TokenResponse>('POST', '/auth/passkey', passkey, { signal: turn }), stayLogged, true));
    }

    resetPassword(code: string, email: string, password: string, stayLogged: boolean, signal?: AbortSignal): Promise<void> {
        const path = `/auth/passwordReset/${encodeURIComponent(code)}`;
        return this.userTurn(signal, turn => this.sign(turn, () => this.api.request<TokenResponse>('POST', path, { email, password }, { signal: turn }), stayLogged, true));
    }

    impersonate(accountId: string, signal?: AbortSignal): Promise<void> {
        const persistent = this.session.persistent;
        const path = `/auth/impersonate?accountId=${encodeURIComponent(accountId)}`;
        return this.userTurn(signal, turn => this.sign(turn, () => this.api.request<TokenResponse>('GET', path, undefined, { signal: turn }), persistent, false));
    }

    stopImpersonating(signal?: AbortSignal): Promise<void> {
        const persistent = this.session.persistent;
        return this.userTurn(signal, turn => this.sign(turn, () => this.api.request<TokenResponse>('POST', '/auth/impersonate/stop', undefined, { signal: turn }), persistent, false));
    }

    signup(body: Record<string, unknown>, signal?: AbortSignal): Promise<void> {
        return this.userTurn(signal, async turn => {
            const created = await this.api.request<TokenResponse>('POST', '/accounts/create', body, { signal: turn });
            if (turn.aborted) throw abortError();
            try {
                await this.load(turn, { token: created.token, persistent: true, owner: '', revision: '' }, true);
            } catch (error) {
                if (turn.aborted || isAbort(error)) throw abortError();
                throw { error: recovery, statusCode: statusOf(error) ?? 0 };
            }
        });
    }

    logout(forgotten?: StoredToken): void {
        this.active?.abort();
        this.life++;
        this.later = null;
        this.laterLife = -1;
        this.refreshing = null;
        this.ended = true;
        this.epochValue++;
        this.session.clear(forgotten);
        this.publish(signedOut);
    }

    private userTurn(screen: AbortSignal | undefined, run: (signal: AbortSignal) => Promise<void>): Promise<void> {
        this.userDepth++;
        return this.enqueue(screen, run, true).finally(() => { this.userDepth--; });
    }

    private enqueue(screen: AbortSignal | undefined, run: (signal: AbortSignal) => Promise<void>, preempt: boolean): Promise<void> {
        if (screen?.aborted) return Promise.reject(abortError());
        const controller = new AbortController();
        if (preempt) {
            this.active?.abort();
            this.active = controller;
        }
        screen?.addEventListener('abort', () => controller.abort(), { once: true });
        const start = () => {
            if (controller.signal.aborted) return Promise.reject(abortError());
            if (!preempt) {
                if (this.userDepth > 0) return Promise.resolve();
                this.active = controller;
            }
            const timer = setTimeout(() => controller.abort(), requestBoundMs);
            return run(controller.signal).finally(() => clearTimeout(timer));
        };
        const task = this.queued ? this.chain.then(() => undefined, () => undefined).then(start) : start();
        this.queued = true;
        const settled = task.then(() => undefined, () => undefined);
        this.chain = settled;
        void settled.finally(() => { if (this.chain === settled) this.queued = false; });
        return task;
    }

    private startRefresh(preempt = true): Promise<void> {
        if (!this.bearer()) return Promise.resolve();
        const task = this.enqueue(undefined, signal => this.reload(signal), preempt).catch(error => { if (!isAbort(error)) throw error; });
        const entry = { promise: task };
        this.refreshing = entry;
        void task.finally(() => { if (this.refreshing === entry) this.refreshing = null; });
        return task;
    }

    private reload(signal: AbortSignal): Promise<void> {
        const stored = this.bearer();
        if (!stored) return Promise.resolve();
        const started = this.epochValue;
        return this.load(signal, stored, false).catch(error => this.refreshFailed(signal, stored, started, error));
    }

    private follow(life: number): Promise<void> {
        if (life !== this.life) return Promise.resolve();
        if (this.userDepth > 0) return this.after(life, this.chain);
        this.later = null;
        this.laterLife = -1;
        this.refreshing = null;
        if (!this.bearer()) return Promise.resolve();
        return this.startRefresh(false);
    }

    private async sign(signal: AbortSignal, obtain: () => Promise<TokenResponse>, persistent: boolean, claim: boolean): Promise<void> {
        const current = this.session.token ? this.session.stored() : null;
        const { token } = await obtain();
        if (signal.aborted) throw abortError();
        await this.load(signal, { token, persistent, owner: current?.owner ?? '', revision: current?.revision ?? '' }, claim, !claim);
    }

    private async load(signal: AbortSignal, candidate: StoredToken, claim: boolean, advance = false): Promise<void> {
        const started = this.epochValue;
        const life = this.life;
        const { token } = await this.api.request<TokenResponse>('GET', '/auth/refresh', undefined, { bearer: candidate.token, signal });
        if (signal.aborted) throw abortError();
        const account = await this.api.request<Account>('GET', '/accounts', undefined, { bearer: token, signal });
        if (signal.aborted) throw abortError();
        if (this.life !== life) return;
        if (!claim && this.epochValue !== started) return;
        await this.finish(token, candidate, claim, account, advance, life, started, signal);
    }

    private async finish(token: string, candidate: StoredToken, claim: boolean, account: Account, advance: boolean, life: number, started: number, signal: AbortSignal): Promise<void> {
        let committed = false;
        const run = () => {
            if (committed || signal.aborted || this.life !== life) return;
            if (!claim && this.epochValue !== started) return;
            const established = claim ? this.session.claim(token, candidate.persistent) : advance ? this.session.advance(token, candidate) : this.session.keep(token, candidate);
            if (!established) return;
            this.epochValue++;
            this.publish({ account, permissions: permissionsFor(account.membershipState, token), impersonated: !!claims(token).impersonator });
            committed = true;
        };
        try {
            await holdSession(signal, run);
        } catch (error) {
            if (!committed && !candidate.persistent && !signal.aborted && !isAbort(error)) run();
            else if (!committed) throw error;
        }
        if (committed) return;
        if (signal.aborted) throw abortError();
    }

    private refreshFailed(signal: AbortSignal, stored: StoredToken, started: number, error: unknown): void {
        if (signal.aborted || isAbort(error) || this.epochValue !== started) return;
        if (statusOf(error) !== 401) return;
        if (this.session.token && this.session.token !== stored.token) return;
        this.logout(stored);
        this.expired();
    }

    private publish(state: AuthState): void {
        this.state = state;
        for (const listener of this.listeners) listener();
    }
}
