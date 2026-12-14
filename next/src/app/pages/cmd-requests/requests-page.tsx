import { useState } from 'react';
import { useAuthState } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { isApiError } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { HistoryRows, HistorySide } from './history-list';
import { NewRequestDialog } from './new-request-dialog';
import { CommandHeader } from './request-bits';
import { RequestCard, type Decide } from './request-card';
import { PhoneRequests } from './request-rows';
import { HistorySheet, RequestSheet } from './request-sheet';
import { useRequests, type HistoryItem, type RequestItem } from './requests-data';
import './cmd-requests.css';

function useDecide(refresh: () => void) {
    const { api, messages } = useCore();
    const [busy, setBusy] = useState(false);
    const decide: Decide = (request, state, overridden) => {
        setBusy(true);
        api.request('PATCH', `/commandrequests/${request.data.id}`, { reviewState: state, overriden: overridden })
            .catch((error: unknown) => messages.show(isApiError(error) && error.error ? error.error : 'The review failed'))
            .finally(() => { setBusy(false); refresh(); });
    };
    return { busy, decide };
}

function Section({ title, count, empty, children }: { title: string; count: number; empty: string; children: React.ReactNode }) {
    return <section className="cq-s" aria-label={title}><h2 className="sh">{title}<small>{count}</small></h2>{count ? children : <div className="pn emp2">{empty}</div>}</section>;
}

export function RequestsPage() {
    const phone = usePhone();
    const { account } = useAuthState();
    const accountId = account?.id ?? '';
    const { query, refresh } = useRequests();
    const { busy, decide } = useDecide(refresh);
    const [creating, setCreating] = useState(false);
    const [open, setOpen] = useState<string | null>(null);
    const [history, setHistory] = useState<HistoryItem | null>(null);
    const all = [...(query.data?.myRequests ?? []), ...(query.data?.otherRequests ?? [])];
    const selected = all.find(item => item.data.id === open);
    const onDecide: Decide = (request, state, overridden) => { setOpen(null); decide(request, state, overridden); };
    const cards = (items: RequestItem[]) => items.map(item => <RequestCard key={item.data.id} request={item} accountId={accountId} busy={busy} onDecide={decide} />);
    return <div className={`app-cmdreq${phone ? ' phone' : ''}`} data-testid="command-requests">
        <CommandHeader />
        <QueryView query={query} failed="Requests failed to load">{data => phone
            ? <div className="pq"><button type="button" className="gd new" onClick={() => setCreating(true)}><i className="mi" aria-hidden="true">add</i>New request</button>
                <PhoneRequests title="Waiting on you" empty="Nothing is waiting on you" items={data.myRequests} onOpen={item => setOpen(item.data.id)} />
                <PhoneRequests title="Other requests" empty="No other requests" items={data.otherRequests} onOpen={item => setOpen(item.data.id)} />
                <HistoryRows accountId={accountId} onOpen={setHistory} />
            </div>
            : <div className="hw"><div className="cq">
                <div className="cqt"><button type="button" className="gd" onClick={() => setCreating(true)}><i className="mi" aria-hidden="true">add</i>New request</button></div>
                <Section title="Waiting on you" count={data.myRequests.length} empty="Nothing is waiting on you">{cards(data.myRequests)}</Section>
                <Section title="Other requests" count={data.otherRequests.length} empty="No other requests">{cards(data.otherRequests)}</Section>
            </div><HistorySide accountId={accountId} /></div>}
        </QueryView>
        {creating ? <NewRequestDialog onClose={() => setCreating(false)} onCreated={refresh} /> : null}
        {selected ? <RequestSheet request={selected} accountId={accountId} busy={busy} onDecide={onDecide} onClose={() => setOpen(null)} /> : null}
        {history ? <HistorySheet item={history} accountId={accountId} onClose={() => setHistory(null)} /> : null}
    </div>;
}
