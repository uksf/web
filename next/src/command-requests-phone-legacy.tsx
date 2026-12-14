import { Fragment, type CSSProperties } from 'react';
import { commandRequests } from './command-requests-fixture';

const icons = { approved: 'check_circle', pending: 'schedule', rejected: 'cancel' };

export function CommandRequestsPhoneLegacy() {
    return <div className="pq"><a href="/command-requests/Cmd-03-1-Request-dialog" className="gd" style={{ justifyContent: 'center' }}><i className="mi">add</i>New request</a>{[true, false].map(waiting => <Fragment key={String(waiting)}><div className="sh">{waiting ? 'Waiting on you' : 'Other requests'}<small>3</small></div>{commandRequests.filter(request => !!request.waiting === waiting).map(request => <div key={request.member + request.kind} className="pn pqc"><div className="t1"><span className="tt" style={{ '--tc': request.colour } as CSSProperties}><i className="mi">{request.icon}</i>{request.kind}</span><span className="f" /><span className="mt">{request.date.split(',')[0]}</span></div><div className="t1"><b>{request.member}</b></div><div className="chg">{request.before}<i className="mi">arrow_forward</i><b>{request.after}</b></div><div className="rsn">{request.reason}</div><div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{request.reviewers.map(reviewer => <span key={reviewer.name} className={`rv ${reviewer.status}${reviewer.me ? ' me' : ''}`}><i className="mi">{icons[reviewer.status]}</i>{reviewer.name}</span>)}</div>{waiting && <div className="acts"><span className="gb">Reject</span><span className="gd">Approve</span></div>}</div>)}</Fragment>)}</div>;
}
