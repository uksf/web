import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '../../../core/api';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { useHub } from '../../hubs';
import { useApiQuery } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { PageNotFound, QueryView } from '../../states';
import { type Confirm, ConfirmDialog, DecisionButtons, RecruiterSelect } from './application-actions';
import { ApplicationPanel, CandidatePanel, ContactsPanel, ContactStrip, ExperiencePanel } from './application-panels';
import { type ChatTab, ChatTabs, CommentThread, useThreadCount } from './chat-panel';
import { ApplicationState, type ApplicationStateValue, type DetailedApplication, fullName, paths, refreshRecruitment } from './recruitment-data';
import '../../../ui/select.css';
import './recruitment.css';

const stateChip: Record<ApplicationStateValue, [string, string]> = { [ApplicationState.Waiting]: ['rvs', 'Waiting'], [ApplicationState.Accepted]: ['rvs ok', 'Accepted'], [ApplicationState.Rejected]: ['rvs no', 'Rejected'] };

type Actions = { busy: boolean; lead: boolean; onState: (state: ApplicationStateValue) => void; onAssign: (id: string) => void; onConfirm: (confirm: Confirm) => void };

function useDecision<TBody>(path: string) {
    const client = useQueryClient();
    const { api } = useCore();
    return useMutation<void, ApiError, TBody>({
        mutationFn: async body => {
            await api.request('POST', path, body);
            await refreshRecruitment(client);
        }
    });
}

function useActions(id: string) {
    const client = useQueryClient();
    const { messages } = useCore();
    const refresh = () => void refreshRecruitment(client);
    useHub('all', { ReceiveAccountUpdate: refresh }, refresh);
    const state = useDecision<{ updatedState: ApplicationStateValue }>(paths.application(id));
    const assign = useDecision<{ newRecruiter: string }>(`${paths.application(id)}/recruiter`);
    const failed = (error: { error?: string }) => messages.show(error.error || 'The change was not saved');
    return {
        busy: state.isPending || assign.isPending,
        onState: (updatedState: ApplicationStateValue) => state.mutate({ updatedState }, { onError: failed }),
        onAssign: (newRecruiter: string) => assign.mutate({ newRecruiter }, { onError: failed })
    };
}

function ChatPanel({ application }: { application: DetailedApplication }) {
    const [tab, setTab] = useState<ChatTab>('application');
    const record = application.account.application;
    const counts = { application: useThreadCount(record.applicationCommentThread), recruiter: useThreadCount(record.recruiterCommentThread) };
    return <div className="pn rvp" data-testid="chat">
        <ChatTabs tab={tab} setTab={setTab} counts={counts} />
        {tab === 'application'
            ? <CommentThread key="application" id={record.applicationCommentThread} hint="The candidate can see this" placeholder={`Write to ${application.account.firstname}`} />
            : <CommentThread key="recruiter" id={record.recruiterCommentThread} hint="Only SR1 can see this" placeholder="Write to SR1" />}
    </div>;
}

function Header({ application, actions }: { application: DetailedApplication; actions: Actions }) {
    const [chip, label] = stateChip[application.account.application.state];
    return <div className="rvh">
        <Link to="/recruitment" className="bk" aria-label="Back to recruitment"><i className="mi">arrow_back</i></Link>
        <div className="who"><h1>{fullName(application.account)}<span className={chip}>{label}</span></h1>{actions.lead ? null : <small>SR1 <b>{application.recruiter}</b></small>}</div>
        <span className="f" />
        {actions.lead ? <RecruiterSelect application={application} busy={actions.busy} onAssign={actions.onAssign} /> : null}
        <DecisionButtons application={application} busy={actions.busy} onState={actions.onState} onConfirm={actions.onConfirm} />
    </div>;
}

function DeskApplication({ application, actions }: { application: DetailedApplication; actions: Actions }) {
    return <div className="rv3">
        <Header application={application} actions={actions} />
        <ContactStrip application={application} />
        <div className="rvg">
            <div className="rvc"><ApplicationPanel application={application} columns={4} /><CandidatePanel application={application} columns={3} /><ExperiencePanel application={application} /></div>
            <div className="rvc"><ChatPanel application={application} /></div>
        </div>
    </div>;
}

function PhoneApplication({ application, actions }: { application: DetailedApplication; actions: Actions }) {
    const [chip, label] = stateChip[application.account.application.state];
    const [tab, setTab] = useState<'details' | 'chat' | 'recruiter'>('details');
    const record = application.account.application;
    const counts = { chat: useThreadCount(record.applicationCommentThread), recruiter: useThreadCount(record.recruiterCommentThread) };
    const item = (id: typeof tab, text: string, count?: number) => <button type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : undefined} onClick={() => setTab(id)}>{text}{count === undefined ? null : <small>{count}</small>}</button>;
    return <div className="p1body pq">
        <div className="pah"><Link to="/recruitment" className="bk" aria-label="Back to recruitment"><i className="mi">arrow_back</i></Link><h1>{fullName(application.account)}</h1><span className={chip}>{label}</span></div>
        <div className="pact"><DecisionButtons application={application} busy={actions.busy} onState={actions.onState} onConfirm={actions.onConfirm} /></div>
        {actions.lead ? <RecruiterSelect application={application} busy={actions.busy} onAssign={actions.onAssign} phone /> : null}
        <nav className="pseg" role="tablist" aria-label="Application views">{item('details', 'Details')}{item('chat', 'Chat', counts.chat)}{item('recruiter', 'SR1 chat', counts.recruiter)}</nav>
        {tab === 'details' ? <><ApplicationPanel application={application} columns={2} /><ContactsPanel application={application} /><CandidatePanel application={application} columns={2} /><ExperiencePanel application={application} /></>
            : <div className="pn rvp" data-testid="chat">{tab === 'chat'
                ? <CommentThread key="application" id={record.applicationCommentThread} hint="The candidate can see this" placeholder={`Write to ${application.account.firstname}`} />
                : <CommentThread key="recruiter" id={record.recruiterCommentThread} hint="Only SR1 can see this" placeholder="Write to SR1" />}</div>}
    </div>;
}

function Application({ application }: { application: DetailedApplication }) {
    const phone = usePhone();
    const { account, permissions } = useAuthState();
    const [confirm, setConfirm] = useState<Confirm | null>(null);
    const handlers = useActions(application.account.id);
    if (application.account.id === account?.id && application.account.application.state === ApplicationState.Waiting) return <Navigate to="/application" replace />;
    const actions: Actions = { ...handlers, lead: permissions.includes('RECRUITER_LEAD'), onConfirm: setConfirm };
    const accept = () => {
        if (!confirm) return;
        handlers.onState(confirm.kind === 'reject' ? ApplicationState.Rejected : ApplicationState.Waiting);
        setConfirm(null);
    };
    return <>
        {phone ? <PhoneApplication application={application} actions={actions} /> : <DeskApplication application={application} actions={actions} />}
        {confirm ? createPortal(<ConfirmDialog confirm={confirm} onCancel={() => setConfirm(null)} onConfirm={accept} />, document.body) : null}
    </>;
}

const missing = { title: 'Application not found', detail: 'This application does not exist', back: { label: 'Back to recruitment', to: '/recruitment' } };

export function ApplicationPage() {
    const { id = '' } = useParams();
    const phone = usePhone();
    const query = useApiQuery<DetailedApplication>(paths.application(id));
    return <div className={phone ? 'app-rec phone' : 'app-rec'} data-testid="application">
        <QueryView query={query} failed="This application failed to load" notFound={missing}>{application => application?.account?.application ? <Application application={application} /> : <PageNotFound {...missing} />}</QueryView>
    </div>;
}
