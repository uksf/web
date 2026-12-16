import { QueryClient, skipToken, useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import type { ApiClient, ApiError } from '../core/api';
import type { Auth } from '../core/auth';
import { useCore } from './core-context';

export function isApiError(error: unknown): error is ApiError {
    return typeof error === 'object' && error !== null && 'statusCode' in error;
}

export function shouldRetry(failureCount: number, error: unknown): boolean {
    return isApiError(error) && error.statusCode === 0 && failureCount < 2;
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

export function apiQueryOptions<T>(api: ApiClient, path: string | null, options: QueryOptions<T> = {}) {
    return {
        ...options,
        queryKey: apiKey(path ?? ''),
        queryFn: path ? () => api.request<T>('GET', path) : skipToken,
        enabled: !!path && (options.enabled ?? true)
    } as UseQueryOptions<T, ApiError, T, readonly unknown[]>;
}

export function useApiQuery<T>(path: string | null, options: QueryOptions<T> = {}) {
    const { api } = useCore();
    return useQuery<T, ApiError, T, readonly unknown[]>(apiQueryOptions(api, path, options));
}

export function useApiMutation<TBody, TResult = unknown>(method: string, path: string | ((body: TBody) => string)) {
    const { api } = useCore();
    return useMutation<TResult, ApiError, TBody>({
        mutationFn: body => api.request<TResult>(method, typeof path === 'function' ? path(body) : path, body)
    });
}

export function useSetApiData() {
    const client = useQueryClient();
    return <T>(path: string, update: (current: T | undefined) => T) => client.setQueryData<T>(apiKey(path), update);
}
