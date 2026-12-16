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
        queryFn: async ({ signal }) => {
            const data = await api.request<T>('GET', path!, undefined, { signal });
            if (signal.aborted) throw signal.reason instanceof Error ? signal.reason : new DOMException('The operation was aborted', 'AbortError');
            return data;
        },
        enabled: !!path && (options.enabled ?? true),
        ...options
    });
}

export function useApiMutation<TBody, TResult = unknown>(method: string, path: string | ((body: TBody) => string)) {
    const { api } = useCore();
    const client = useQueryClient();
    return useMutation<TResult, ApiError, TBody>({
        mutationFn: async body => {
            const resolved = typeof path === 'function' ? path(body) : path;
            const result = await api.request<TResult>(method, resolved, body);
            await settleAccountWrite(client, method, resolved);
            return result;
        }
    });
}

export function useSetApiData() {
    const client = useQueryClient();
    return <T>(path: string, update: (current: T | undefined) => T) => client.setQueryData<T>(apiKey(path), update);
}

function trainingRead(key: readonly unknown[]): boolean {
    const path = String(key[1]);
    return key[0] === 'api' && (path === '/accounts/training' || path.startsWith('/accounts/training?') || path.startsWith('/accounts/training/'));
}

function accountReads(method: string, path: string): ((query: { queryKey: readonly unknown[] }) => boolean) | null {
    if (method === 'GET') return null;
    const qualifications = /^\/accounts\/([^/]+)\/qualifications$/.exec(path);
    if (qualifications) {
        const key = `/accounts/${qualifications[1]}/qualifications`;
        return query => query.queryKey[0] === 'api' && (query.queryKey[1] === key || trainingRead(query.queryKey));
    }
    if (path === '/accounts/training' || path.startsWith('/accounts/training?') || path.startsWith('/accounts/training/')) return query => trainingRead(query.queryKey);
    return null;
}

export async function settleAccountWrite(client: QueryClient, method: string, path: string): Promise<void> {
    const match = accountReads(method, path);
    if (!match) return;
    await client.cancelQueries({ predicate: match });
    await client.invalidateQueries({ predicate: match });
}
