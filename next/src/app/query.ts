import { QueryClient, useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import type { ApiError } from '../core/api';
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

export const apiKey = (path: string) => ['api', path] as const;

type QueryOptions<T> = Omit<UseQueryOptions<T, ApiError, T, readonly unknown[]>, 'queryKey' | 'queryFn'>;

export function useApiQuery<T>(path: string | null, options: QueryOptions<T> = {}) {
    const { api } = useCore();
    return useQuery<T, ApiError, T, readonly unknown[]>({
        queryKey: apiKey(path ?? ''),
        queryFn: () => api.request<T>('GET', path!),
        enabled: !!path && (options.enabled ?? true),
        ...options
    });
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

export function invalidateTraining(client: QueryClient) {
    return client.invalidateQueries({ predicate: query => query.queryKey[0] === 'api' && String(query.queryKey[1]).startsWith('/accounts/training') });
}
