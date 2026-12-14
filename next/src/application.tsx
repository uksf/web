import { useState } from 'react';
import { NotFound } from './ui/states';
import { ApplicationPanel, type ApplicationActions, CandidatePanel, ChatPanel, DecisionButtons, ExperiencePanel, RecruiterSelect, stateChip } from './application-parts';
import { useBoardWidth } from './auth-shell';
import { applications, type Application as ApplicationData } from './rec-applications';
import { DeskChrome, PhoneChrome } from './section-chrome';
import sand from './rec-sand.json';
import './ui/rec.css';
import './ui/rec-dialog.css';
import './ui/rec-phone.css';

export type ApplicationProps = { id: string; confirmReject?: boolean; width?: number } & ApplicationActions;

function RejectDialog({ application, onCancel, onConfirm }: { application: ApplicationData; onCancel: () => void; onConfirm?: () => void }) {
    return <div className="ovl c154"><div className="dlc" role="dialog" aria-modal="true" aria-labelledby="reject-title">
        <span className="ic red"><i className="mi">person_off</i></span>
        <h3 id="reject-title">{`Reject ${application.name}?`}</h3>
        <p>{application.rejectNote}</p>
        <div className="dlf row" style={{ display: 'flex', gap: 10 }}><button type="button" className="bt s" style={{ height: 36, borderRadius: 6 }} onClick={onCancel}>Cancel</button><button type="button" className="bt rf" style={{ height: 36, borderRadius: 6 }} onClick={onConfirm}>Reject application</button></div>
    </div></div>;
}

function DeskApplication({ application, actions, confirming, setConfirming }: { application: ApplicationData; actions: ApplicationActions; confirming: boolean; setConfirming: (open: boolean) => void }) {
    const [chip, label] = stateChip[application.state];
    const dialog = confirming ? <RejectDialog application={application} onCancel={() => setConfirming(false)} onConfirm={actions.onReject} /> : null;
    return <DeskChrome scope={confirming ? 'rec rec-dialog' : 'rec'} active="Recruitment" sand="desk" board={sand.desk} width={1440} height={900} extra={dialog}>
        <main className="pg"><div className="rv3">
            <div className="rvh">
                <a href="/recruitment" className="bk"><i className="mi">arrow_back</i></a>
                <div className="who"><h1>{application.name}<span className={chip}>{label}</span></h1></div>
                <span className="f" />
                <RecruiterSelect application={application} actions={actions} />
                <DecisionButtons application={application} actions={{ ...actions, onReject: () => setConfirming(true) }} />
            </div>
            <div className="pn rvstrip">
                <span><i className="mi">headset_mic</i><i className={application.teamspeak ? 'dt on' : 'dt'} />{application.teamspeak ? <b>{`Online as ${application.teamspeak}`}</b> : 'TeamSpeak offline'}</span>
                <span><i className="mi">forum</i><i className="dt" />Discord offline</span>
                <a>Steam profile</a>
                <a>{application.email}</a>
            </div>
            <div className="rvg" style={{ gridTemplateColumns: '1fr 440px' }}>
                <div className="rvc"><ApplicationPanel application={application} columns={4} /><CandidatePanel application={application} columns={3} /><ExperiencePanel application={application} /></div>
                <div className="rvc"><ChatPanel application={application} actions={actions} /></div>
            </div>
        </div></main>
    </DeskChrome>;
}

function PhoneApplication({ application, actions }: { application: ApplicationData; actions: ApplicationActions }) {
    const [chip, label] = stateChip[application.state];
    const [tab, setTab] = useState('details');
    const tabLink = (id: string, text: string, count?: number) => <a role="tab" tabIndex={0} aria-selected={tab === id} className={tab === id ? 'on' : undefined} onClick={() => setTab(id)}>{text}{count === undefined ? null : <small>{count}</small>}</a>;
    return <PhoneChrome scope="recp" sand="phone" board={sand.phone} width={375} height={1340}>
        <main className="pg"><div className="p1body pq">
            <div className="pah"><a href="/recruitment" className="bk"><i className="mi">arrow_back</i></a><h1>{application.name}</h1><span className={chip}>{label}</span></div>
            <div className="pact"><DecisionButtons application={application} actions={actions} /></div>
            <RecruiterSelect application={application} actions={actions} phone />
            <nav className="pseg" role="tablist">{tabLink('details', 'Details')}{tabLink('chat', 'Chat', application.messages.length)}{tabLink('recruiter', 'SR1 chat', application.recruiterChat)}</nav>
            <ApplicationPanel application={application} columns={2} />
            <div className="pn rvp"><h3>Contacts</h3><div className="rvk">
                <div><small>TeamSpeak</small><span className={application.teamspeak ? 'on' : 'no'}>{application.teamspeak ? `Online as ${application.teamspeak}` : 'Offline'}</span></div>
                <div><small>Discord</small><span className="no">Offline</span></div>
                <div><small>Steam</small><a>Steam profile</a></div>
                <div><small>Email</small><a>{application.email}</a></div>
            </div></div>
            <CandidatePanel application={application} columns={2} />
            <ExperiencePanel application={application} />
        </div></main>
    </PhoneChrome>;
}

export function Application({ id, confirmReject = false, width, ...actions }: ApplicationProps) {
    const application = applications[id];
    const [confirming, setConfirming] = useState(confirmReject);
    const phone = useBoardWidth(width) < 600;
    if (!application) return <NotFound title="Application not found" detail="This application does not exist" />;
    return phone ? <PhoneApplication application={application} actions={actions} /> : <DeskApplication application={application} actions={actions} confirming={confirming} setConfirming={setConfirming} />;
}
