import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Flag } from '../../../ui/flag';
import { countryName } from './countries';
import { type ActiveApplication, days, fullName, mediumDate, processingColour, useTeamspeak } from './recruitment-data';

export const applicationHref = (id: string) => `/recruitment/${id}`;

export function ProcessingChip({ count, difference }: { count: number; difference: number }) {
    return <span className="rcp" style={{ '--pc': processingColour(difference) } as CSSProperties}><i className="mi" aria-hidden="true">schedule</i>{days(count)}</span>;
}

export function NationFlag({ nation }: { nation?: string }) {
    return nation ? <Flag country={countryName(nation)} /> : null;
}

function Teamspeak({ id }: { id: string }) {
    const state = useTeamspeak(id);
    const text = state.isPending ? 'Checking' : state.isError ? 'Unavailable' : state.data?.online ? `Online as ${state.data.nickname}` : 'Offline';
    return <span className="tsx"><i className={state.data?.online ? 'dt on' : 'dt'} />{text}</span>;
}

export function ApplicantCard({ application }: { application: ActiveApplication }) {
    const { account } = application;
    return <div className="pn rcc app-card" data-testid="applicant-card">
        <div className="t"><NationFlag nation={account.nation} /><Link className="app-card-link" to={applicationHref(account.id)}><b>{fullName(account)}</b></Link><span className="f" /><ProcessingChip count={application.daysProcessing} difference={application.processingDifference} /></div>
        <div className="l"><span><i className="mi" aria-hidden="true">person</i>SR1 <b>{application.recruiter}</b></span><span><i className="mi" aria-hidden="true">event</i>{`Applied ${mediumDate(account.application.dateCreated)}`}</span></div>
        <div className="l"><Teamspeak id={account.id} /><a className="lk" href={`mailto:${account.email}`} target="_blank" rel="noreferrer">{account.email}</a><a className="lk" href={application.steamProfile} target="_blank" rel="noreferrer">Steam profile</a></div>
    </div>;
}

export function PhoneCard({ application }: { application: ActiveApplication }) {
    const { account } = application;
    return <div className="pn pcd app-card" data-testid="applicant-card">
        <div className="t"><NationFlag nation={account.nation} /><Link className="app-card-link" to={applicationHref(account.id)}><b>{fullName(account)}</b></Link><span className="f" /><ProcessingChip count={application.daysProcessing} difference={application.processingDifference} /></div>
        <small>SR1 <b>{application.recruiter}</b>{` · Applied ${mediumDate(account.application.dateCreated)}`}</small>
    </div>;
}
