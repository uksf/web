import { QueryClient, skipToken, useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import type { ApiClient, ApiError, RequestOptions } from '../core/api';
import type { Auth } from '../core/auth';
import { useCore } from './core-context';
import { useInSkeleton } from './skeleton';

export function isApiError(error: unknown): error is ApiError {
    return typeof error === 'object' && error !== null && 'statusCode' in error;
}

export function shouldRetry(failureCount: number, error: unknown): boolean {
    return isApiError(error) && error.statusCode === 0 && failureCount < 2;
}

export function loadFailed(query: { data?: unknown; isError: boolean; error: unknown }): boolean {
    const status = isApiError(query.error) ? query.error.statusCode : 0;
    const refused = status >= 400 && status < 500;
    return query.isError && (query.data === undefined || refused);
}

export function createQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: { retry: shouldRetry, refetchOnWindowFocus: false, staleTime: 30_000 },
            mutations: { retry: false }
        }
    });
}

export function evictOnIdentityChange(auth: Auth, client: QueryClient, onAccountChange: () => void): () => void {
    const identity = () => {
        const { account, permissions } = auth.getSnapshot();
        return { id: account?.id, permissions: [...permissions].sort().join() };
    };
    let last = identity();
    return auth.subscribe(() => {
        const next = identity();
        const accountChanged = next.id !== last.id;
        if (accountChanged || next.permissions !== last.permissions) client.removeQueries();
        if (accountChanged) onAccountChange();
        last = next;
    });
}

export const apiKey = (path: string) => ['api', path] as const;

type QueryOptions<T> = Omit<UseQueryOptions<T, ApiError, T, readonly unknown[]>, 'queryKey' | 'queryFn'>;

export function apiQueryOptions<T>(api: ApiClient, path: string | null, options: QueryOptions<T> = {}, request: RequestOptions = {}) {
    return {
        ...options,
        queryKey: apiKey(path ?? ''),
        queryFn: path ? ({ signal }) => api.request<T>('GET', path, undefined, { ...request, signal }) : skipToken,
        enabled: !!path && (options.enabled ?? true)
    } as UseQueryOptions<T, ApiError, T, readonly unknown[]>;
}

export function useApiQuery<T>(path: string | null, options: QueryOptions<T> = {}, request: RequestOptions = {}) {
    const { api } = useCore();
    const placeholder = useInSkeleton();
    return useQuery<T, ApiError, T, readonly unknown[]>(apiQueryOptions(api, path, placeholder ? { ...options, enabled: false } : options, request));
}

export function useApiMutation<TBody, TResult = unknown>(method: string, path: string | ((body: TBody) => string)) {
    const { api, auth } = useCore();
    const client = useQueryClient();
    return useMutation<TResult, ApiError, TBody>({
        mutationFn: async body => {
            const resolved = typeof path === 'function' ? path(body) : path;
            const result = await api.request<TResult>(method, resolved, body);
            await settleAccountWrite(client, method, resolved);
            if (writeRefreshesAuth(method, resolved, auth.getSnapshot().account?.id)) await auth.refresh();
            return result;
        }
    });
}

export function useSetApiData() {
    const client = useQueryClient();
    return <T>(path: string, update: (current: T | undefined) => T | undefined) => client.setQueryData<T>(apiKey(path), update);
}

type Cached = { queryKey: readonly unknown[] };
type Match = (query: Cached) => boolean;

export type WriteScope = { accountId?: string; recipient?: string; kind?: string };

const readPath = (query: Cached) => query.queryKey[0] === 'api' ? String(query.queryKey[1] ?? '') : '';
const starts = (prefix: string): Match => query => readPath(query).startsWith(prefix);
const equals = (path: string): Match => query => readPath(query) === path;
const anyOf = (...matches: Match[]): Match => query => matches.some(match => match(query));

function trainingRead(key: readonly unknown[]): boolean {
    const path = String(key[1]);
    return key[0] === 'api' && (path === '/accounts/training' || path.startsWith('/accounts/training?') || path.startsWith('/accounts/training/'));
}

const accountDocument = (id?: string): Match => query => {
    const path = readPath(query);
    if (id) return path === `/accounts/${id}` || path === '/accounts';
    return path === '/accounts' || /^\/accounts\/[^/]+$/.test(path);
};

const loaReads: Match = query => readPath(query).startsWith('/loa?') || readPath(query).startsWith('/loa/');
const dischargeReads: Match = query => readPath(query) === '/discharges' || readPath(query).startsWith('/discharges?');
const unitReads: Match = query => {
    const path = readPath(query);
    return path === '/units' || path.startsWith('/units/') || path.startsWith('/units?');
};
const deploymentReads = (id?: string): Match => query => {
    const path = readPath(query);
    return id ? path === `/accounts/${id}/deployments` : /^\/accounts\/[^/]+\/deployments$/.test(path);
};
const catalogueReads: Match = query => {
    const path = readPath(query);
    return path === '/trainings' || path.startsWith('/trainings/') || path.startsWith('/trainings?') || path === '/training-categories' || path.startsWith('/training-categories');
};

function requestReads(kind: string | undefined, recipient?: string): Match {
    const key = (kind ?? '').toLowerCase();
    const account = accountDocument(recipient);
    const requests = starts('/commandrequests');
    if (!key) return anyOf(requests, accountDocument(), loaReads, dischargeReads, unitReads);
    if (key === 'loa') return anyOf(requests, loaReads, account);
    if (key === 'discharge' || key === 'reinstate member') return anyOf(requests, account, dischargeReads, unitReads);
    if (key === 'transfer' || key === 'auxiliary transfer' || key === 'secondary transfer' || key === 'unit removal' || key === 'chain of command position' || key === 'medic attachment') return anyOf(requests, account, unitReads);
    return anyOf(requests, account);
}

function accountReads(method: string, path: string, scope?: WriteScope): Match | 'clear' | null {
    if (method === 'POST' && path.startsWith('/discharges/reinstate/')) return anyOf(dischargeReads, accountDocument(scope?.accountId));
    if (method === 'GET') return null;
    if (method === 'HUB') return requestReads(undefined, scope?.recipient);
    if (method === 'PUT' && path === '/accounts/password') return 'clear';
    const qualifications = /^\/accounts\/([^/]+)\/qualifications$/.exec(path);
    if (qualifications) {
        const key = `/accounts/${qualifications[1]}/qualifications`;
        return query => query.queryKey[0] === 'api' && (query.queryKey[1] === key || trainingRead(query.queryKey));
    }
    if (path === '/accounts/training' || path.startsWith('/accounts/training?') || path.startsWith('/accounts/training/')) return anyOf(starts('/command/members?'), query => trainingRead(query.queryKey));
    if (path === '/accounts/name') return accountDocument();
    const owned = /^\/accounts\/([^/]+)\/(teamspeak\/|updatesetting$)/.exec(path);
    if (owned) return accountDocument(decodeURIComponent(owned[1]));
    if (path.startsWith('/steamcode/')) return anyOf(accountDocument(scope?.accountId), deploymentReads(scope?.accountId));
    if (path.startsWith('/discordcode/')) return accountDocument(scope?.accountId);
    if (path === '/commandrequests/create/loa' || /^\/loa\/[^/]+$/.test(path)) return loaReads;
    if (/^\/commandrequests\/[^/]+$/.test(path)) return requestReads(scope?.kind, scope?.recipient ?? scope?.accountId);
    if (path === '/units' || path.startsWith('/units/')) return unitReads;
    if (path === '/trainings' || path.startsWith('/trainings/') || path === '/training-categories' || path.startsWith('/training-categories/')) return catalogueReads;
    if (path.startsWith('/commentthread/') && !path.includes('/canpost/')) return equals(path.split('/').slice(0, 3).join('/'));
    if (path.startsWith('/recruitment/applications/')) return anyOf(
        equals(path.replace(/\/recruiter$/, '')),
        equals('/recruitment/applications/active'),
        starts('/recruitment/applications/completed?'),
        equals('/recruitment/stats'),
        starts('/commentthread/canpost/')
    );
    if (path === '/boards' || path.startsWith('/boards/')) return anyOf(equals('/boards'), starts('/boards/'));
    if (path.startsWith('/docs/folders')) return starts('/docs/folders');
    if (path === '/variables' || path.startsWith('/variables/')) return equals('/variables');
    if (path.startsWith('/modpack/releases')) return starts('/modpack/releases');
    return null;
}

export function writeRefreshesAuth(method: string, path: string, accountId?: string, recipient?: string): boolean {
    if (recipient && accountId && recipient === accountId) return true;
    if (method === 'PUT' && path === '/accounts/name') return true;
    if (method === 'POST' && (path.startsWith('/steamcode/') || path.startsWith('/discordcode/'))) return true;
    const owned = (pattern: RegExp) => {
        const match = pattern.exec(path);
        return !!match && (!accountId || decodeURIComponent(match[1]) === accountId);
    };
    if (method === 'PUT' && owned(/^\/accounts\/([^/]+)\/updatesetting$/)) return true;
    if (method === 'POST' && owned(/^\/accounts\/([^/]+)\/teamspeak\//)) return true;
    return false;
}

export async function settleAccountWrite(client: QueryClient, method: string, path: string, scope?: WriteScope): Promise<void> {
    const match = accountReads(method, path, scope);
    if (!match) return;
    if (match === 'clear') {
        client.clear();
        return;
    }
    await client.cancelQueries({ predicate: match });
    if (method === 'PATCH' && path.startsWith('/units/')) {
        await client.invalidateQueries({ queryKey: apiKey(path), refetchType: 'none' });
        await client.invalidateQueries({ predicate: query => match(query) && readPath(query) !== path });
        return;
    }
    await client.invalidateQueries({ predicate: match });
}
