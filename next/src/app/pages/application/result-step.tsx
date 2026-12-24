import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../core/auth-context';
import { useCore } from '../../core-context';
import { askAdmin, serverSaid } from '../../messages';
import { useApiQuery } from '../../query';
import { applicationStates, candidateName, formatDate, teamspeakUrl, type ApplicantAccount } from './application-data';
import { ApplicationChat } from './application-chat';
import { Help, StepHead } from './application-parts';
import { DetailsForm, detailsFrom, type Details } from './details-form';

function ChatPanel({ account, closed }: { account: ApplicantAccount; closed?: boolean }) {
    const thread = account.application?.applicationCommentThread;
    return <section className="pn stack chat" aria-label="Application chat"><h3>Application Chat</h3>{thread ? <ApplicationChat threadId={thread} accountId={account.id} closed={closed} /> : <span className="muted">No chat for this application</span>}</section>;
}

function EditApplication({ account }: { account: ApplicantAccount }) {
    const { api, messages } = useCore();
    const auth = useAuth();
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const update = (details: Details) => {
        setPending(true);
        api.request('PUT', `/accounts/${account.id}/application`, details).then(() => {
            messages.done('Application updated', { body: 'Your changes are saved' });
            return auth.refresh();
        }, (error: unknown) => { messages.failed('The application was not updated', { body: serverSaid(error, askAdmin) }); }).finally(() => setPending(false));
    };
    if (!open) return <section className="pn"><div className="arow"><div><h3>Edit Application</h3><p className="muted sub">Change your experience, background, role preferences and where you heard about UKSF</p></div><span className="sp" /><button type="button" className="btn q sm" onClick={() => setOpen(true)}>Edit</button></div></section>;
    return <section className="edit stack" aria-label="Edit Application"><h3 className="eh">Edit Application</h3><DetailsForm key={JSON.stringify(detailsFrom(account))} ariaLabel="Edit Application" initial={detailsFrom(account)} label="Update" pending={pending} requireChange onSubmit={update} actions={<button type="button" className="btn q" onClick={() => setOpen(false)}>Close</button>} /></section>;
}

function Submitted({ account }: { account: ApplicantAccount }) {
    return <div className="fc wide">
        <StepHead step="Application" next="Submitted" bar="100%" title="Submitted" />
        <div className="g2s">
            <div className="stack">
                <section className="pn acc"><span className="dic gold"><i className="mi">task_alt</i></span><h2>Application submitted</h2><p>We have your application. An SR1 recruitment officer will contact you soon</p><p>Your SR1 is your point of contact. They explain how we play and answer your questions</p><p>You can edit parts of your application below and message your SR1 here</p></section>
                <section className="pn stack"><h3>Before your candidate op</h3>
                    <div className="cst">
                        <div className="nx"><i className="n">1</i><span><b>Set up the modpack</b><small>Install the mods we play with. It takes about an hour</small></span><Link className="btn sm" to="/modpack/guide">Open the guide</Link></div>
                        <div className="nx"><i className="n">2</i><span><b>Join TeamSpeak</b><small>uk-sf.co.uk. SR1s have a red <b className="rtag">R</b> tag. Ask them anything</small></span><a className="btn q sm" href={teamspeakUrl}>Join</a></div>
                        <div className="nx"><i className="n">3</i><span><b>Change your names</b><small>Set your Arma profile name and your TeamSpeak name to <b>{candidateName(account)}</b></small></span></div>
                    </div>
                    <div className="cnote"><p>Every applicant plays one candidate op with us before joining. It shows you how we play, the missions we run and the people you will play with. Some ops are not typical of our normal missions. Your SR1 tells you if yours is one of them</p><p>Anyone can join the General Discussion lobby. Private Discussion lobbies are private. Ask the people inside before you join</p></div>
                </section>
                <EditApplication account={account} />
            </div>
            <ChatPanel account={account} />
        </div>
        <Help />
    </div>;
}

function Rejected({ account }: { account: ApplicantAccount }) {
    return <div className="fc">
        <StepHead step="Application" next="Rejected" bar="100%" title="Rejected" />
        <section className="pn acc"><span className="dic red"><i className="mi">person_off</i></span><h2>Application rejected</h2><p>We are sorry, but your application to join UKSF was rejected. Thank you for your interest in our unit. We hope you find a suitable alternative</p></section>
        <ChatPanel account={account} />
        <Help />
    </div>;
}

function Facts({ values, className }: { values: [string, string][]; className: string }) {
    return <div className={className}>{values.map(([label, value]) => <div key={label}><small>{label}</small><span>{value || '-'}</span></div>)}</div>;
}

function Accepted({ account }: { account: ApplicantAccount }) {
    const application = account.application;
    const recruiter = useApiQuery<{ displayName?: string }>(application?.recruiter ? `/accounts/${application.recruiter}` : null);
    const roles = account.rolePreferences ?? [];
    return <div className="fc accepted apply-accepted">
        <StepHead kicker="Your application" title="Accepted" />
        <div className="pn rvp"><h3>Application</h3><Facts className="rvfa" values={[['Applied', formatDate(application?.dateCreated)], ['Accepted', formatDate(application?.dateAccepted)], ['SR1', recruiter.data?.displayName ?? '']]} /></div>
        <div className="pn rvp"><h3>Your details</h3><Facts className="rvf" values={[['Name', `${account.firstname} ${account.lastname}`], ['Date of birth', formatDate(account.dob)], ['Found us through', account.reference ?? ''], ['Military experience', account.militaryExperience ? 'Yes' : 'No']]} /><div className="lrow s56 p55 stack rvt"><small>Background</small><p>{account.background}</p></div></div>
        <div className="pn rvp"><h3>Experience</h3><div><div className="lrow s56 p55 stack rvt"><small>Arma experience</small><p>{account.armaExperience}</p></div><div className="lrow s56 p55 stack rvt"><small>Previous units</small><p>{account.unitsExperience}</p></div><div className="lrow s56 p55 stack rvt"><small>Role preferences</small><div className="rvch">{roles.length ? roles.map(role => <span key={role}>{role}</span>) : <em>None</em>}</div></div></div></div>
        <div className="pn rvp chat"><h3>Application chat</h3>{application?.applicationCommentThread ? <ApplicationChat threadId={application.applicationCommentThread} accountId={account.id} closed /> : null}</div>
    </div>;
}

export function ResultStep({ account }: { account: ApplicantAccount }) {
    if (!account.application) return <div className="fc"><StepHead kicker="Application" title="Application unavailable" /><section className="pn">No application record is available for this account</section></div>;
    const state = account.application.state;
    if (state === applicationStates.accepted) return <Accepted account={account} />;
    if (state === applicationStates.rejected) return <Rejected account={account} />;
    return <Submitted account={account} />;
}
