import { useSearchParams } from 'react-router-dom';
import { useHub } from '../../hubs';
import { useApiQuery } from '../../query';
import type { Member, Paged } from './types';

export const viewModes = [['all', 'All'], ['coc', 'My CoC'], ['unit', 'My unit']] as const;
export type ViewMode = typeof viewModes[number][0];

export const sorts = [
    { value: 'name:1', label: 'Name (A - Z)' }, { value: 'name:-1', label: 'Name (Z - A)' },
    { value: 'rank:1', label: 'Rank (High - Low)' }, { value: 'rank:-1', label: 'Rank (Low - High)' },
    { value: 'role:1', label: 'Role (A - Z)' }, { value: 'role:-1', label: 'Role (Z - A)' }
];

export const buildQuery = (filter: string) => filter.replace(/( +)(and)( +)/gi, '&&').replace(/( +)(or)( +)/gi, '||');

export function useMembersState() {
    const [params, setParams] = useSearchParams();
    const filter = params.get('filter') ?? '';
    const page = Math.max(0, Number(params.get('page') ?? 0) || 0);
    const size = Math.max(1, Number(params.get('size') ?? 15) || 15);
    const sortParam = `${params.get('sort') ?? 'name'}:${params.get('dir') ?? '1'}`;
    const sort = sorts.some(item => item.value === sortParam) ? sortParam : 'name:1';
    const view: ViewMode = viewModes.find(([mode]) => mode === params.get('view'))?.[0] ?? 'all';
    const grouped = params.get('group') === 'true';
    const selected = params.get('member');
    const update = (changes: Record<string, string | null>) => setParams(() => {
        const next = new URLSearchParams(window.location.search);
        Object.entries(changes).forEach(([key, value]) => value === null ? next.delete(key) : next.set(key, value));
        return next;
    }, { replace: true });
    return { filter, page, size, sort, view, grouped, selected, update };
}

const apiEnum = (value: string) => value[0].toUpperCase() + value.slice(1);

export function membersPath({ filter, page, size, sort, view, grouped }: { filter: string; page: number; size: number; sort: string; view: ViewMode; grouped: boolean }) {
    const [mode, direction] = sort.split(':');
    const search = new URLSearchParams({ page: String(grouped ? 1 : page + 1), pageSize: String(grouped ? 500 : size), query: buildQuery(filter), sortMode: apiEnum(mode), sortDirection: direction, viewMode: apiEnum(view) });
    return `/command/members?${search.toString()}`;
}

export function useMembers(path: string) {
    const query = useApiQuery<Paged<Member>>(path, { placeholderData: previous => previous });
    const refetch = () => void query.refetch();
    useHub('all', { ReceiveAccountUpdate: refetch }, refetch);
    return query;
}
