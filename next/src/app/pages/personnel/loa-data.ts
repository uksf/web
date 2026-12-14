import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import type { Permission } from '../../../core/permissions';
import { apiKey, useApiQuery } from '../../query';
import { isoDay, nextWeekday, parseIsoDay, type Day } from './loa-dates';
import type { Loa, PagedLoas } from './loa-timeline';

export type ViewMode = 'all' | 'coc' | 'mine';
export type DateMode = 'all' | 'nextOp' | 'nextTraining' | 'select';
export type LoaFilters = { view: ViewMode; date: DateMode; filter: string; day: Day | null };

const viewModes: ViewMode[] = ['all', 'coc', 'mine'];
const dateModes: DateMode[] = ['all', 'nextOp', 'nextTraining', 'select'];
export const ganttPageSize = 100;
export const pastPageSize = 15;

export function buildQuery(filter: string): string {
    return filter.replace(/( +)(and)( +)/gi, '&&').replace(/( +)(or)( +)/gi, '||');
}

export function targetDay(filters: LoaFilters, today: Day): Day | null {
    if (filters.date === 'nextOp') return nextWeekday(today, 6);
    if (filters.date === 'nextTraining') return nextWeekday(today, 3);
    if (filters.date === 'select') return filters.day ?? today;
    return null;
}

export function loasPath(selectionMode: 'current' | 'future' | 'past', filters: LoaFilters, filter: string, page: number, pageSize: number, today: Day): string {
    const dateMode = selectionMode === 'past' ? filters.date : 'all';
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), query: buildQuery(filter), selectionMode, dateMode, viewMode: filters.view });
    if (dateMode === 'select') params.set('selectedDate', `${isoDay(filters.day ?? today)}T00:00:00.000Z`);
    return `/loa?${params}`;
}

export function useLoaFilters(): [LoaFilters, (patch: Partial<LoaFilters>) => void] {
    const [params, setParams] = useSearchParams();
    const view = viewModes.find(mode => mode === params.get('view')) ?? 'all';
    const date = dateModes.find(mode => mode === params.get('date')) ?? 'all';
    const filters: LoaFilters = { view, date, filter: params.get('filter') ?? '', day: date === 'select' ? parseIsoDay(params.get('day')) : null };
    const update = (patch: Partial<LoaFilters>) => {
        const next = { ...filters, ...patch };
        const values = new URLSearchParams();
        if (next.view !== 'all') values.set('view', next.view);
        if (next.date !== 'all') values.set('date', next.date);
        if (next.filter) values.set('filter', next.filter);
        if (next.date === 'select' && next.day !== null) values.set('day', isoDay(next.day));
        setParams(values, { replace: true });
    };
    return [filters, update];
}

export function useLoaList(path: string) {
    return useApiQuery<PagedLoas>(path, { staleTime: 0, placeholderData: previous => previous });
}

export function useRefreshLoas() {
    const client = useQueryClient();
    return () => client.invalidateQueries({ predicate: query => String(query.queryKey[1]).startsWith('/loa?') && query.queryKey[0] === apiKey('')[0] });
}

export function canViewReason(loa: Loa, permissions: readonly Permission[]): boolean {
    return loa.inChainOfCommand || permissions.includes('NCO') || permissions.includes('COMMAND') || permissions.includes('RECRUITER');
}

export function canDelete(loa: Loa, permissions: readonly Permission[]): boolean {
    return loa.inChainOfCommand || permissions.includes('PERSONNEL');
}
