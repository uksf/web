import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthState } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { apiKey, isApiError, settleAccountWrite, writeRefreshesAuth } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { HistoryRows, HistorySide } from './history-list';
import { NewRequestDialog } from './new-request-dialog';
import { CommandHeader } from './request-bits';
import { RequestCard, type Decide } from './request-card';
import { PhoneRequests } from './request-rows';
import { HistorySheet, RequestSheet } from './request-sheet';
import { sampleRequests, useRequests, type HistoryItem, type RequestItem } from './requests-data';
import './cmd-requests.css';

function useDecide() {
    const { api, auth, messages } = useCore();
    const client = useQueryClient();
    const mutation = useMutation({
        mutationFn: async ({ request, state, overridden }: { request: RequestItem; state: number; overridden: boolean }) => {
            const path = `/commandrequests/${request.data.id}`;
            await api.request('PATCH', path, { reviewState: state, overriden: overridden });
            await settleAccountWrite(client, 'PATCH', path, { recipient: request.data.recipient, kind: request.data.type });
            const accountId = auth.getSnapshot().account?.id;
            if (writeRefreshesAuth('PATCH', path, accountId, request.data.recipient)) await auth.refresh();
        },
        onError: (error: unknown) => {
            messages.failed(isApiError(error) && error.error ? error.error : 'The review failed');
            void client.invalidateQueries({ queryKey: apiKey('/commandrequests') });
        }
    });
    const decide = (request: RequestItem, state: number, overridden: boolean, settled?: () => void) => { mutation.mutate({ request, state, overridden }, { onSettled: settled }); };
    const decisionOn = (request: RequestItem) => mutation.isPending && mutation.variables.request.data.id === request.data.id ? mutation.variables : undefined;
    return { busy: mutation.isPending, decisionOn, decide };
}

function Section({ title, count, empty, children }: { title: string; count: number; empty: string; children: React.ReactNode }) {
    return <section className="cq-s" aria-label={title}><h2 className="sh">{title}<small>{count}</small></h2>{count ? children : <div className="pn emp2">{empty}</div>}</section>;
}

export function RequestsPage() {
    const phone = usePhone();
    const { account } = useAuthState();
    const accountId = account?.id ?? '';
    const { query, refresh } = useRequests();
    const { busy, decisionOn, decide } = useDecide();
    const [creating, setCreating] = useState(false);
    const [open, setOpen] = useState<string | null>(null);
    const [history, setHistory] = useState<HistoryItem | null>(null);
    const all = [...(query.data?.myRequests ?? []), ...(query.data?.otherRequests ?? [])];
    const selected = all.find(item => item.data.id === open);
    const onDecide: Decide = (request, state, overridden) => decide(request, state, overridden, () => setOpen(current => current === request.data.id ? null : current));
    const cards = (items: RequestItem[]) => items.map(item => <RequestCard key={item.data.id} request={item} accountId={accountId} busy={busy} decision={decisionOn(item)} onDecide={decide} />);
    return <div className={`app-cmdreq${phone ? ' phone' : ''}`} data-testid="command-requests">
        <CommandHeader />
        <QueryView query={query} failed="Requests failed to load" sample={sampleRequests}>{data => phone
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
        {selected ? <RequestSheet request={selected} accountId={accountId} busy={busy} decision={decisionOn(selected)} onDecide={onDecide} onClose={() => setOpen(null)} /> : null}
        {history ? <HistorySheet item={history} accountId={accountId} onClose={() => setHistory(null)} /> : null}
    </div>;
}
