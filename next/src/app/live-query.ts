import { useRef } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '../core/api';
import { useCore } from './core-context';
import { apiKey } from './query';

type Publication<T> = (current: T) => T;

export function useLiveQuery<T>(path: string | null, onSnapshot?: (data: T) => void) {
    const { api } = useCore();
    const client = useQueryClient();
    const pending = useRef<{ path: string; updates: Publication<T>[] } | null>(null);
    const queryKey = apiKey(path ?? '');
    const query = useQuery<T, ApiError>({
        queryKey,
        staleTime: 0,
        queryFn: !path ? skipToken : async ({ signal }) => {
            const updates: Publication<T>[] = [];
            pending.current = { path, updates };
            try {
                const snapshot = await api.request<T>('GET', path, undefined, { signal });
                signal.throwIfAborted();
                onSnapshot?.(snapshot);
                return updates.reduce((data, apply) => apply(data), snapshot as T);
            } finally {
                if (pending.current?.updates === updates) pending.current = null;
            }
        }
    });
    const publish = (apply: Publication<T>) => {
        if (!path) return;
        if (pending.current?.path === path) pending.current.updates.push(apply);
        client.setQueryData<T>(queryKey, current => current === undefined ? undefined : apply(current));
    };
    return { query, publish };
}
