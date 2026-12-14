import { useMutation } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';

export type Call = { method: string; path: string; body?: unknown };

export function useCall<T = unknown>() {
    const { api } = useCore();
    return useMutation<T, ApiError, Call>({ mutationFn: call => api.request<T>(call.method, call.path, call.body) });
}
