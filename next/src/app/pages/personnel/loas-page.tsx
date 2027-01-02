import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { ConfirmDialog } from '../../../ui/confirm-dialog';
import type { ApiError } from '../../../core/api';
import { useRunning } from '../../../ui/use-running';
import { useCore } from '../../core-context';
import { useApiMutation } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { PageFailed, PageLoading } from '../../states';
import { dayName, dayOf, longDate, shortDate, ukHour, ukToday } from './loa-dates';
import { canDelete, canViewReason, ganttPageSize, loasPath, pastPageSize, targetDay, useLoaFilters, useLoaList, useRefreshLoas, type LoaFilters } from './loa-data';
import { LoaGantt, LoaStrips, type RowAccess } from './loa-gantt';
import { PastLoas } from './loa-past';
import { usePan } from './loa-pan';
import { buildGantt, buildStrips, ganttLength, ganttLimits, onLeave, stripsLength, stripsLimits, type Loa } from './loa-timeline';
import { LoaToolbar } from './loa-toolbar';
import { NewLoaDialog, type LoaBody } from './new-loa-dialog';
import { PersonnelFrame } from './personnel-frame';

function NoMatches({ text, onClear }: { text: string; onClear: () => void }) {
    return <div className="pn"><div className="est sm"><i className="mi">filter_alt_off</i><b>{text}</b><button type="button" className="b2c" onClick={onClear}>Clear filter</button></div></div>;
}

function heading(filters: LoaFilters, target: number) {
    if (filters.date === 'nextOp') return `Away for Saturday op on ${dayName(target)}`;
    if (filters.date === 'nextTraining') return `Away for Wednesday training on ${dayName(target)}`;
    return `Away for ${dayName(target)}`;
}

function leaveWhen(filters: LoaFilters, target: number | null) {
    if (target === null) return 'today';
    if (filters.date === 'nextOp') return 'for the next op';
    if (filters.date === 'nextTraining') return 'for the next training';
    return `on ${shortDate(target)}`;
}

function useFilterText(filters: LoaFilters, update: (patch: Partial<LoaFilters>) => void): [string, (value: string) => void] {
    const [text, setText] = useState(filters.filter);
    useEffect(() => {
        if (text === filters.filter) return;
        const timer = setTimeout(() => update({ filter: text }), 150);
        return () => clearTimeout(timer);
    }, [text, filters.filter]);
    return [text, setText];
}

function Timeline({ loas, filters, today, phone, access, onDelete, onClear }: { loas: Loa[]; filters: LoaFilters; today: number; phone: boolean; access: RowAccess; onDelete: (loa: Loa) => void; onClear: () => void }) {
    const [open, setOpen] = useState<string | null>(null);
    const target = targetDay(filters, today);
    const pan = usePan(target, phone ? stripsLimits(loas, today, target) : ganttLimits(loas, today, target), phone ? stripsLength : ganttLength(target));
    const selection = { open, onToggle: (id: string) => setOpen(open === id ? null : id), onDelete, access };
    const away = onLeave(loas, target ?? today);
    const head = target === null || !phone ? null : <div className="qhd"><b>{heading(filters, target)}</b><span className="qct">{away}</span></div>;
    if (!loas.length) return <>{head}{filters.filter ? <NoMatches text={`No current or future LOAs match ${filters.filter}`} onClear={onClear} /> : <div className="pn"><div className="est sm"><i className="mi">event_available</i><b>No current or future LOAs</b></div></div>}</>;
    return <>{head}{phone ? <LoaStrips strips={buildStrips(loas, today, target, pan.shift)} pan={pan} selection={selection} /> : <LoaGantt gantt={buildGantt(loas, today, target, pan.shift)} pan={pan} label={`${away} on leave ${leaveWhen(filters, target)}`} selection={selection} />}</>;
}

export function LoasPage() {
    const phone = usePhone();
    const { permissions } = useAuthState();
    const { messages } = useCore();
    const [filters, update] = useLoaFilters();
    const [text, setText] = useFilterText(filters, update);
    const [pastPage, setPastPage] = useState(1);
    const location = useLocation();
    const [creating, setCreating] = useState(false);
    useEffect(() => { if ((location.state as { newLoa?: boolean } | null)?.newLoa) setCreating(true); }, [location.key, location.state]);
    const [deleting, setDeleting] = useState<Loa | null>(null);
    const today = ukToday();
    const refresh = useRefreshLoas();
    const current = useLoaList(loasPath('current', filters, filters.filter, 1, ganttPageSize, today));
    const future = useLoaList(loasPath('future', filters, filters.filter, 1, ganttPageSize, today));
    const past = useLoaList(loasPath('past', filters, filters.filter, pastPage, pastPageSize, today));
    const create = useApiMutation<LoaBody>('POST', '/commandrequests/create/loa');
    const remove = useApiMutation<Loa>('DELETE', loa => `/loa/${loa.id}`);
    const { track, running } = useRunning();
    const access: RowAccess = { canView: loa => canViewReason(loa, permissions), canDelete: loa => canDelete(loa, permissions), removing: loa => running(loa.id) };
    const change = (patch: Partial<LoaFilters>) => { setPastPage(1); update(patch); };
    const clear = () => { setText(''); change({ filter: '' }); };
    const failed = [current, future, past].find(query => query.isError);
    const loading = [current, future, past].some(query => query.isPending);
    const submit = (body: LoaBody) => create.mutate(body, {
        onSuccess: () => setCreating(false),
        onError: error => messages.failed(error.error)
    });
    const confirmDelete = () => {
        const loa = deleting;
        setDeleting(null);
        if (loa) track(loa.id, remove.mutateAsync(loa)).catch((error: ApiError) => messages.failed(error.error));
    };
    const body = failed ? <PageFailed title="LOAs did not load" detail={failed.error?.statusCode ? failed.error.error : undefined} onRetry={() => refresh()} />
        : loading || !current.data || !future.data || !past.data ? <PageLoading />
            : <>
                <Timeline loas={[...current.data.data, ...future.data.data]} filters={filters} today={today} phone={phone} access={access} onDelete={setDeleting} onClear={clear} />
                <PastLoas result={past.data} page={pastPage} pageSize={pastPageSize} phone={phone} access={access} onPage={setPastPage} empty={filters.filter ? <NoMatches text={`No past LOAs match ${filters.filter}`} onClear={clear} /> : <div className="pn"><div className="est sm"><i className="mi">history</i><b>No past LOAs</b></div></div>} />
            </>;
    return <PersonnelFrame tab="loas">
        <LoaToolbar filters={filters} filterText={text} today={today} onFilterText={setText} onChange={change} onNew={() => setCreating(true)} />
        {body}
        {creating ? <NewLoaDialog today={today} hour={ukHour()} sheet={phone} busy={create.isPending} onClose={() => setCreating(false)} onSubmit={submit} /> : null}
        {deleting ? <div className="dialogs app-dialogs"><ConfirmDialog title={`Delete the LOA for ${deleting.name}?`} body={`From ${longDate(dayOf(deleting.start))} to ${longDate(dayOf(deleting.end))}. This cannot be undone`} confirmLabel="Delete LOA" destructive scrim interactive onCancel={() => setDeleting(null)} onConfirm={confirmDelete} /></div> : null}
    </PersonnelFrame>;
}
