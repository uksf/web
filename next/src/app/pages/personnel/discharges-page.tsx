import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import type { ApiError } from '../../../core/api';
import { useCore } from '../../core-context';
import { askAdmin, serverSaid, useRetry } from '../../messages';
import { settleAccountWrite, useApiMutation, useApiQuery, useSetApiData } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { DischargeHistory, DischargeRow, type DischargeCollection } from './discharge-rows';
import { Expand } from '../../../ui/expand';
import { Pager } from '../../../ui/pager';
import { PersonnelFrame, SearchField } from './personnel-frame';
import { ReinstateDialog } from './reinstate-dialog';

const sizes = [10, 15, 30];

function useDebounced(value: string, delay: number) {
    const [settled, setSettled] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => setSettled(value), delay);
        return () => clearTimeout(timer);
    }, [value, delay]);
    return settled;
}

function useDischargeActions() {
    const { api, messages } = useCore();
    const client = useQueryClient();
    const setData = useSetApiData();
    const [pending, setPending] = useState<string[]>([]);
    const [requesting, setRequesting] = useState<{ person: DischargeCollection; reason: string } | null>(null);
    const retry = useRetry();
    const hold = (id: string, on: boolean) => setPending(current => on ? [...current, id] : current.filter(item => item !== id));
    const reinstate = useMutation<DischargeCollection[], ApiError, DischargeCollection>({
        mutationFn: async person => {
            const path = `/discharges/reinstate/${person.id}`;
            const result = await api.request<DischargeCollection[]>('POST', path);
            await settleAccountWrite(client, 'POST', path, { accountId: person.accountId });
            return result;
        }
    });
    const create = useApiMutation<{ recipient: string; reason: string }>('POST', '/commandrequests/create/reinstate');
    const startRequest = (person: DischargeCollection, reason = '') => setRequesting({ person, reason });
    return {
        pending, requesting, busy: create.isPending,
        startRequest,
        cancelRequest: () => { if (!create.isPending) setRequesting(null); },
        reinstate: function restore(person: DischargeCollection) {
            const again = retry(() => restore(person));
            hold(person.id, true);
            void reinstate.mutateAsync(person)
                .catch((error: unknown) => messages.failed(`${person.name} was not reinstated`, { body: serverSaid(error, askAdmin), recovery: again }))
                .finally(() => hold(person.id, false));
        },
        submitRequest: (reason: string) => {
            if (!requesting) return;
            const { person } = requesting;
            const again = retry(() => startRequest(person, reason));
            create.mutate({ recipient: person.accountId, reason }, {
                onSuccess: () => {
                    setRequesting(null);
                    setData<DischargeCollection[]>('/discharges', current => (current ?? []).map(item => item.id === person.id ? { ...item, requestExists: true } : item));
                },
                onError: error => { setRequesting(null); messages.failed('The reinstate request was not created', { body: serverSaid(error, askAdmin), recovery: again }); }
            });
        }
    };
}

function DischargeList({ people, initialFilter, refresh }: { people: DischargeCollection[]; initialFilter: string; refresh: ReactNode }) {
    const phone = usePhone();
    const { permissions } = useAuthState();
    const [params, setParams] = useSearchParams();
    const [filter, setFilter] = useState(initialFilter);
    const needle = useDebounced(filter, 150).trim().toLowerCase();
    const size = sizes.includes(Number(params.get('size'))) ? Number(params.get('size')) : 15;
    const filtered = people.filter(person => person.name.toLowerCase().includes(needle));
    const lastPage = Math.max(Math.ceil(filtered.length / size) - 1, 0);
    const page = Math.min(Math.max(Number(params.get('page')) || 0, 0), lastPage);
    const [open, setOpen] = useState<string | null>(initialFilter ? filtered[0]?.id ?? null : null);
    const actions = useDischargeActions();
    const write = (next: { filter?: string; page?: number }) => {
        const values = new URLSearchParams(params);
        const text = next.filter ?? filter;
        if (text) values.set('filter', text); else values.delete('filter');
        const target = next.page ?? page;
        if (target) values.set('page', String(target)); else values.delete('page');
        setParams(values, { replace: true });
    };
    const go = (target: number) => { setOpen(null); write({ page: target }); };
    const rows = filtered.slice(page * size, page * size + size);
    return <>
        <div className="p1bar">{refresh}<SearchField label="Filter discharges" placeholder="Filter by name" value={filter} onChange={value => { setFilter(value); setOpen(null); write({ filter: value, page: 0 }); }} /><span className="f" /><Pager page={page} size={size} total={filtered.length} onPage={go} /></div>
        <div className="pn p1dl list-rows">
            {rows.length ? rows.map(person => <div className="row-box" key={person.id}>
                <DischargeRow person={person} open={open === person.id} phone={phone} onToggle={() => setOpen(open === person.id ? null : person.id)} />
                <Expand open={open === person.id}><DischargeHistory person={person} phone={phone} actions={{ personnel: permissions.includes('PERSONNEL'), pending: actions.pending.includes(person.id), onReinstate: () => actions.reinstate(person), onRequest: () => actions.startRequest(person) }} /></Expand>
            </div>) : <div className="est sm"><i className="mi">filter_alt_off</i><b>{needle ? `No discharges match ${filter.trim()}` : 'No discharges'}</b>{needle ? <button type="button" className="b2c" onClick={() => { setFilter(''); write({ filter: '', page: 0 }); }}>Clear filter</button> : null}</div>}
        </div>
        {actions.requesting ? <ReinstateDialog person={actions.requesting.person} draft={actions.requesting.reason} busy={actions.busy} onClose={actions.cancelRequest} onSubmit={actions.submitRequest} /> : null}
    </>;
}

export function DischargesPage() {
    const [params] = useSearchParams();
    const { filter: routeFilter } = useParams();
    const query = useApiQuery<DischargeCollection[]>('/discharges', { staleTime: 0 });
    const initialFilter = params.get('filter') ?? routeFilter ?? '';
    const refresh = <button type="button" className={`${query.isFetching ? 'ib gb rf spin' : 'ib gb rf'} icb lg`} aria-label="Refresh" title="Refresh" onClick={() => void query.refetch()}><i className="mi">refresh</i></button>;
    return <PersonnelFrame tab="discharges"><QueryView query={query} failed="Discharges did not load">{people => <DischargeList people={people} initialFilter={initialFilter} refresh={refresh} />}</QueryView></PersonnelFrame>;
}
