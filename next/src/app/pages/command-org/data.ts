import { useAuthState } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { useMutation } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { isApiError, useApiQuery } from '../../query';
import { memberName, type Member, type Paged } from './types';

export const censusPath = '/command/members?page=1&pageSize=1000&query=&sortMode=Name&sortDirection=0&viewMode=All';

export function useCensus() {
    return useApiQuery<Paged<Member>>(censusPath);
}

export function holders(census: Paged<Member> | undefined, matches: (member: Member) => boolean): string[] {
    return (census?.data ?? []).filter(matches).map(memberName);
}

export function useDelete<TResult = unknown>(path: (id: string) => string) {
    const { api } = useCore();
    return useMutation<TResult, ApiError, string>({ mutationFn: id => api.request<TResult>('DELETE', path(id)) });
}

export function useIsAdmin(): boolean {
    return useAuthState().permissions.includes('ADMIN');
}

export function useShowError() {
    const { messages } = useCore();
    return (error: unknown) => messages.show(isApiError(error) && error.error ? error.error : 'The change was not saved');
}

export function barWidth(count: number, most: number): number {
    if (!count || !most) return 0;
    return Math.max(4, Math.round((count / most) * 60));
}
