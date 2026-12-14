import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { navigation } from './home-fixture';
import { commandRequestHistory, commandRequests, type Request } from './command-requests-fixture';
import { CommandRequestsSand } from './command-requests-sand';
import { CommandRequestsDialog } from './command-requests-dialog';
import { memberRequestFixtures, requestDialogFixtures } from './command-requests-dialog-fixture';
import { commandRequestsBoards } from './command-requests-boards';
import { CommandRequestsHistory } from './command-requests-history';
import { CommandRequestsMemberBackground } from './command-requests-member-background';
import { CommandRequestsPhone } from './command-requests-phone';
import { CommandRequestsSheet } from './command-requests-sheet';
import { CommandRequestsNew } from './command-requests-new';
import { CommandRequestsMobileForm, mobileRankFixture, mobileTransferFixture, mobileRoleFixture, mobilePositionFixture, mobileRemovalFixture, mobileMedicFixture, mobileDischargeFixture } from './command-requests-mobile-form';
import { CommandOrgTraining } from './command-org-training';
import { ConfirmDialog } from './ui/confirm-dialog';
import { CommandOrgPhoneTrainingRequest } from './command-org-phone-training-request';
import './command-requests-new.css';

const updateTraining = { members: ['Pte.Ellingham.O', 'Pte.Dunmore.W', 'Pte.Kowalski.J', 'LCpl.Fairbairn.G'], training: ['Fast Rope Qualified', 'Night Vision'], action: 'Add' as const, existing: { 'Pte.Ellingham.O': ['Night Vision'], 'LCpl.Fairbairn.G': ['Fast Rope Qualified', 'Night Vision'] } };
const sections = ['Requests', 'Members', 'Units', 'Ranks', 'Roles', 'Training'];
const icons = { approved: 'check_circle', pending: 'schedule', rejected: 'cancel' };

function RequestCard({ request, onDecision }: { request: Request; onDecision: (decision: string) => void }) {
    const [overrideOpen, setOverrideOpen] = useState(false);
    return <div className="pn rqc"><div className="rqh"><span className="tt" style={{ '--tc': request.colour } as CSSProperties}><i className="mi">{request.icon}</i>{request.kind}</span><b>{request.member}</b><span className="f" /><span className="mt">{request.date}</span></div><div className="rqb"><div className="chg">{request.before}<i className="mi">arrow_forward</i><b>{request.after}</b></div><div className="rsn">{request.reason}</div></div><div className="rqf"><span className="lb">Reviewers</span>{request.reviewers.map(reviewer => <span key={reviewer.name} className={`rv ${reviewer.status}${reviewer.me ? ' me' : ''}`}><i className="mi">{icons[reviewer.status]}</i>{reviewer.name}</span>)}<span className="f" />{request.override && <span className="ovw"><button className="gb ovr" onClick={() => setOverrideOpen(!overrideOpen)}><i className="mi">gavel</i>Override<i className="mi">arrow_drop_down</i></button>{overrideOpen && <span className="command-requests-menu"><button onClick={() => onDecision('Override approve')}>Override approve</button><button onClick={() => onDecision('Override reject')}>Override reject</button></span>}</span>}{request.waiting && <><button className="gb" onClick={() => onDecision('Reject')}><i className="mi">close</i>Reject</button><button className="gd" onClick={() => onDecision('Approve')}><i className="mi">check</i>Approve</button></>}</div></div>;
}

function History() {
    return <div className="hcol"><div className="sh">History<small /></div><a href="/command-requests/Cmd-23-Requests-history" className="pn" style={{ padding: 0, display: 'block' }}>{commandRequestHistory.map(item => <div className="hli" key={item.member}><span className="mi" style={{ color: item.colour }}>{item.icon}</span><div><div className="tx"><b>{item.member}</b>{` ${item.verb} `}<b>{item.value}</b></div><div className="sub">{item.detail}</div></div></div>)}</a><a href="/command-requests/Cmd-23-Requests-history" className="hmore">All history</a></div>;
}

export function CommandRequests({ id: fixture = 'Cmd-01-Requests' }: { id?: string }) {
    const [width, setWidth] = useState(() => typeof window === 'undefined' ? 1440 : window.innerWidth);
    useEffect(() => {
        const resize = () => setWidth(window.innerWidth);
        window.addEventListener('resize', resize);
        return () => window.removeEventListener('resize', resize);
    }, []);
    const mobileFormMatch = width < 768 ? /^Cmd-03-([1-7])-Request-dialog$/.exec(fixture) : null;
    const id = mobileFormMatch ? commandRequestsBoards.find(item => item.id.startsWith(`Mobile-${40 + Number(mobileFormMatch[1])}-`))!.id : fixture === 'Cmd-01-Requests' && width < 768 ? 'Mobile-21-Phone-Requests' : fixture === 'Cmd-01-Requests' && width <= 768 ? 'Mobile-11-Tablet-Requests' : fixture;
    const [requests, setRequests] = useState(commandRequests);
    const [rejecting, setRejecting] = useState<Request | null>(null);
    const empty = id === 'Cmd-02-Requests-empty';
    const items = empty ? requests.filter(item => !item.waiting) : requests;
    const dialogIndex = /^Cmd-03-([1-8])-/.exec(id)?.[1];
    const memberDialog = id === 'Cmd-24-Request-from-member' ? memberRequestFixtures[0] : id === 'Cmd-25-Medic-from-member' ? memberRequestFixtures[1] : null;
    const board = commandRequestsBoards.find(item => item.id === id) ?? commandRequestsBoards[0];
    if (id === 'Mobile-21-Phone-Requests') return <CommandRequestsPhone height={board.height} width={fixture === 'Cmd-01-Requests' ? width : undefined} />;
    if (id === 'Mobile-40-Phone-New-request') return <CommandRequestsPhone height={board.height} legacy><CommandRequestsNew /></CommandRequestsPhone>;
    const mobileForm = id.startsWith('Mobile-41-') ? mobileRankFixture : id.startsWith('Mobile-42-') ? mobileTransferFixture : id.startsWith('Mobile-43-') ? mobileRoleFixture : id.startsWith('Mobile-44-') ? mobilePositionFixture : id.startsWith('Mobile-45-') ? mobileRemovalFixture : id.startsWith('Mobile-46-') ? mobileMedicFixture : id.startsWith('Mobile-47-') ? mobileDischargeFixture : null;
    if (mobileForm) return <CommandRequestsPhone height={board.height} legacy><CommandRequestsMobileForm fixture={mobileForm} onSubmit={() => { window.location.href = '/command-requests/Mobile-21-Phone-Requests'; }} /></CommandRequestsPhone>;
    if (id === 'Mobile-48-Phone-Update-training') return <CommandRequestsPhone height={board.height} legacy><CommandOrgPhoneTrainingRequest fixture={updateTraining} onSubmit={() => { window.location.href = '/command-requests/Mobile-21-Phone-Requests'; }} onClose={() => { window.location.href = '/command-requests/Mobile-40-Phone-New-request'; }} /></CommandRequestsPhone>;
    const sheet = id.startsWith('Mobile-49-') ? 'request' : id.startsWith('Mobile-50-') ? 'override' : id.startsWith('Mobile-51-') ? 'history' : null;
    if (sheet) return <CommandRequestsPhone height={board.height}><CommandRequestsSheet kind={sheet} /></CommandRequestsPhone>;
    return <div className="vh command-requests" style={{ '--board-width': `${fixture === 'Cmd-01-Requests' ? width : board.width}px`, '--board-height': `${board.height}px` } as CSSProperties}><div className="fx"><CommandRequestsSand phone={board.width < 768} width={fixture === 'Cmd-01-Requests' ? width : board.width} height={board.height} /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a href="/home/Home-2-Notifications" className="ic">notifications_none</a><a href="/home/Home-4-Profile-menu" className="av">JH</a></div><div className="vh-b"><nav className="vh-n">{navigation.map(([icon, name]) => <a href={name === 'Command' ? '/command-requests/Cmd-01-Requests' : `/${name.toLowerCase()}`} className={name === 'Command' ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav><main className="pg"><div className="ph"><div><h1>Command</h1></div></div><nav className="p1tabs">{sections.map(name => <a href={name === 'Requests' ? '/command-requests/Cmd-01-Requests' : `/command/${name.toLowerCase()}`} className={name === (memberDialog ? 'Members' : 'Requests') ? 'on' : ''} key={name}>{name}</a>)}</nav>{memberDialog ? <CommandRequestsMemberBackground /> : id === 'Cmd-23-Requests-history' || id === 'W-Cmd-23-Requests-history-fix' ? <CommandRequestsHistory /> : <div className="hw"><div className="cq"><div className="cqt"><a href="/command-requests/Cmd-03-1-Request-dialog" className="gd"><i className="mi">add</i>New request</a></div>{[true, false].map(waiting => <Fragment key={String(waiting)}><div className="sh">{waiting ? 'Waiting on you' : 'Other requests'}<small>{items.filter(item => !!item.waiting === waiting).length}</small></div>{waiting && items.every(item => !item.waiting) && <div className="pn emp2">Nothing is waiting on you</div>}{items.filter(item => !!item.waiting === waiting).map(item => <RequestCard key={item.member + item.kind} request={item} onDecision={decision => { if (decision.toLowerCase().includes('reject')) setRejecting(item); else setRequests(current => current.filter(request => request !== item)); }} />)}</Fragment>)}</div><History /></div>}</main>{(dialogIndex || memberDialog) && <CommandRequestsDialog key={id} fixture={memberDialog ?? requestDialogFixtures[Number(dialogIndex) - 1]} memberOrigin={!!memberDialog} onSubmit={() => { window.location.href = memberDialog ? '/command/members' : '/command-requests/Cmd-01-Requests'; }} />}{rejecting && <div className="dialogs"><ConfirmDialog title="Reject request?" body="Reject this request?" confirmLabel="Reject" destructive scrim interactive onCancel={() => setRejecting(null)} onConfirm={() => { setRequests(current => current.filter(request => request !== rejecting)); setRejecting(null); }} /></div>}{id === 'Cmd-26-Update-training' && <CommandOrgTraining fixture={updateTraining} onSubmit={() => { window.location.href = '/command-requests/Cmd-01-Requests'; }} onClose={() => { window.location.href = '/command-requests/Cmd-01-Requests'; }} />}</div></div>;
}
