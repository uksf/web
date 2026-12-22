import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { settleAccountWrite } from '../../query';

export type Call = { method: string; path: string; body?: unknown };

export function useCall<T = unknown>() {
    const { api } = useCore();
    const client = useQueryClient();
    return useMutation<T, ApiError, Call>({
        mutationFn: async call => {
            const result = await api.request<T>(call.method, call.path, call.body);
            await settleAccountWrite(client, call.method, call.path);
            return result;
        }
    });
}
