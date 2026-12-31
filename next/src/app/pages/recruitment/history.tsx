import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Pager } from '../../../ui/pager';
import { Select } from '../../../ui/select';
import { useApiQuery } from '../../query';
import { PageFailed } from '../../states';
import { applicationHref } from './applicant-cards';
import { buildQuery, type CompletedApplication, days, historyOutcome, type Paged, type Recruiter, shortDate } from './recruitment-data';

const sorts = [
    { value: 'dateCompleted:-1', label: 'Newest first' },
    { value: 'dateCompleted:1', label: 'Oldest first' },
    { value: 'dateApplied:-1', label: 'Applied, newest first' },
    { value: 'dateApplied:1', label: 'Applied, oldest first' },
    { value: 'name:1', label: 'Name, A to Z' },
    { value: 'name:-1', label: 'Name, Z to A' }
];

function readState(params: URLSearchParams) {
    const sort = `${params.get('sort') ?? 'dateCompleted'}:${params.get('dir') ?? '-1'}`;
    return {
        filter: params.get('filter') ?? '',
        page: Number(params.get('page') ?? 0) || 0,
        size: Number(params.get('size') ?? 15) || 15,
        recruiter: params.get('recruiter') ?? '',
        sort: sorts.some(option => option.value === sort) ? sort : sorts[0].value
    };
}

type HistoryState = ReturnType<typeof readState>;

function useHistoryState() {
    const [params, setParams] = useSearchParams();
    const latest = useRef(params);
    const awaited = useRef('');
    useEffect(() => {
        if (awaited.current && awaited.current !== params.toString()) return;
        awaited.current = '';
        latest.current = params;
    }, [params]);
    const state = readState(params);
    const update = (next: Partial<HistoryState>) => {
        const merged = { ...readState(latest.current), ...next };
        const [mode, dir] = merged.sort.split(':');
        latest.current = new URLSearchParams({ filter: merged.filter, page: String(merged.page), size: String(merged.size), recruiter: merged.recruiter, sort: mode, dir });
        awaited.current = latest.current.toString();
        setParams(latest.current, { replace: true });
    };
    return [state, update] as const;
}

export function History({ recruiters, loading }: { recruiters: Recruiter[]; loading: boolean }) {
    const [state, update] = useHistoryState();
    const [text, setText] = useState(state.filter);
    useEffect(() => {
        if (text === state.filter) return;
        const timer = setTimeout(() => update({ filter: text, page: 0 }), 150);
        return () => clearTimeout(timer);
    }, [text]);
    const [mode, dir] = state.sort.split(':');
    const query = new URLSearchParams({ page: String(state.page + 1), pageSize: String(state.size), query: buildQuery(state.filter), sortMode: mode, sortDirection: dir, recruiterId: state.recruiter });
    const result = useApiQuery<Paged<CompletedApplication>>(`/recruitment/applications/completed?${query}`, { placeholderData: keepPreviousData });
    const total = result.data?.totalCount ?? 0;
    const filters = [{ value: '', label: 'All SR1' }, ...recruiters.map(item => ({ value: item.id, label: item.name }))];
    return <>
        <div className="rcbar">
            <div className="inp2"><i className="mi" aria-hidden="true">search</i><input aria-label="Search history" title="Use AND or OR to combine filters" placeholder="Name, rank, role or unit" value={text} onChange={event => setText(event.target.value)} /></div>
            {loading ? <button type="button" className="gb" disabled><i className="mi" aria-hidden="true">filter_list</i>Loading SR1s</button> : <Select className="gb" label="SR1" value={state.recruiter} options={filters} onChange={recruiter => update({ recruiter, page: 0 })}>{option => <><i className="mi">filter_list</i>{option.label}<i className="mi">arrow_drop_down</i></>}</Select>}
            <Select className="gb" label="Sort" value={state.sort} options={sorts} onChange={sort => update({ sort, page: 0 })}>{option => <><i className="mi">sort</i>{option.label}<i className="mi">arrow_drop_down</i></>}</Select>
            <span className="f" />
            <Pager page={state.page} size={state.size} total={total} onPage={page => update({ page })} />
        </div>
        {result.isError ? <PageFailed title="Application history failed to load" onRetry={() => result.refetch()} />
            : <div className="pn rct" data-testid="history" aria-busy={result.isPending}>
                <div className="rcr h"><span>Name</span><span>SR1</span><span>Applied</span><span>Outcome</span><span>Took</span></div>
                {result.data && !result.data.data.length ? <div className="rcr"><span className="s">No applications match</span></div> : null}
                {(result.data?.data ?? []).map(row => {
                    const outcome = historyOutcome(row);
                    return <Link key={row.account.id} to={applicationHref(row.account.id)} className="lrow s42 rcr"><b>{row.displayName}</b><span className="s">{row.recruiter}</span><span className="s">{shortDate(row.account.application.dateCreated)}</span><span className="o" style={{ '--oc': outcome.colour } as CSSProperties}><i className="mi" aria-hidden="true">{outcome.icon}</i>{outcome.label}</span><span className="s">{days(row.daysProcessed)}</span></Link>;
                })}
            </div>}
    </>;
}
