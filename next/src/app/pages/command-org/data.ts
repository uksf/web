import { useAuthState } from '../../../core/auth-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { isApiError, settleAccountWrite, useApiQuery } from '../../query';
import { memberName, type Member, type Paged } from './types';

export const censusPath = '/command/members?page=1&pageSize=1000&query=&sortMode=Name&sortDirection=1&viewMode=All';

export function useCensus() {
    return useApiQuery<Paged<Member>>(censusPath);
}

export function holders(census: Paged<Member> | undefined, matches: (member: Member) => boolean): string[] {
    return (census?.data ?? []).filter(matches).map(memberName);
}

export function useDelete<TResult = unknown>(path: (id: string) => string) {
    const { api } = useCore();
    const client = useQueryClient();
    return useMutation<TResult, ApiError, string>({
        mutationFn: async id => {
            const resolved = path(id);
            const result = await api.request<TResult>('DELETE', resolved);
            await settleAccountWrite(client, 'DELETE', resolved);
            return result;
        }
    });
}

export function useIsAdmin(): boolean {
    return useAuthState().permissions.includes('ADMIN');
}

export function useShowError() {
    const { messages } = useCore();
    return (error: unknown) => messages.failed(isApiError(error) && error.error ? error.error : 'The change was not saved');
}

export function barWidth(count: number, most: number): number {
    if (!count || !most) return 0;
    return Math.round(4 + (count / most) * 56);
}
