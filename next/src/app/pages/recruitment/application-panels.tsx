import type { ReactNode } from 'react';
import { NationFlag, ProcessingChip } from './applicant-cards';
import { countryName } from '../../../core/countries';
import { ApplicationState, days, type DetailedApplication, mediumDate, type OnlineState, paths, useOnline } from './recruitment-data';

const field = (label: string, value: ReactNode) => <div key={label}><small>{label}</small><span>{value}</span></div>;

export function ageColour(application: DetailedApplication): string {
    const { years, months } = application.age;
    if (years >= application.acceptableAge) return 'var(--ok-strong)';
    if (years === application.acceptableAge - 1 && months === 11) return 'var(--goldenrod)';
    return 'var(--alert)';
}

export const ageText = ({ years, months }: DetailedApplication['age']) => `${years} ${years === 1 ? 'year' : 'years'}${months > 0 ? ` ${months} ${months === 1 ? 'month' : 'months'}` : ''}`;

export function useContacts(id: string) {
    const teamspeak = useOnline(paths.teamspeak(id));
    const discord = useOnline(paths.discord(id));
    return { teamspeak, discord };
}

export function discordText(state: OnlineState | null | undefined, displayName: string): string {
    if (!state) return 'Offline';
    if (state.online) return state.nickname !== displayName ? `Online as ${state.nickname}` : 'Online';
    return state.nickname === '' ? 'Offline (not in server)' : 'Offline';
}

function contactText(query: ReturnType<typeof useOnline>, displayName?: string): string {
    if (query.isPending) return 'Checking';
    if (query.isError) return 'Unavailable';
    if (displayName !== undefined) return discordText(query.data, displayName);
    return query.data?.online ? `Online as ${query.data.nickname}` : 'Offline';
}

export function ContactStrip({ application }: { application: DetailedApplication }) {
    const { teamspeak, discord } = useContacts(application.account.id);
    return <div className="pn rvstrip" data-testid="contacts">
        <span><i className="mi" aria-hidden="true">headset_mic</i><i className={teamspeak.data?.online ? 'dt on' : 'dt'} />
            {teamspeak.data?.online ? <b>{contactText(teamspeak)}</b> : `TeamSpeak ${contactText(teamspeak).toLowerCase()}`}
        </span>
        <span><i className="mi" aria-hidden="true">forum</i><i className={discord.data?.online ? 'dt on' : 'dt'} />{`Discord ${contactText(discord, application.displayName).toLowerCase()}`}</span>
        <a href={application.steamProfile} target="_blank" rel="noreferrer">Steam profile</a>
        <a href={`mailto:${application.account.email}`} target="_blank" rel="noreferrer">{application.account.email}</a>
    </div>;
}

export function ContactsPanel({ application }: { application: DetailedApplication }) {
    const { teamspeak, discord } = useContacts(application.account.id);
    return <div className="pn rvp"><h3>Contacts</h3><div className="rvk">
        <div><small>TeamSpeak</small><span className={teamspeak.data?.online ? 'on' : 'no'}>{contactText(teamspeak)}</span></div>
        <div><small>Discord</small><span className={discord.data?.online ? 'on' : 'no'}>{contactText(discord, application.displayName)}</span></div>
        <div><small>Steam</small><a href={application.steamProfile} target="_blank" rel="noreferrer">Steam profile</a></div>
        <div><small>Email</small><a href={`mailto:${application.account.email}`} target="_blank" rel="noreferrer">{application.account.email}</a></div>
    </div></div>;
}

export function ApplicationPanel({ application, columns }: { application: DetailedApplication; columns: number }) {
    const record = application.account.application;
    const average = days(application.averageProcessingTime);
    const fields = record.state === ApplicationState.Waiting
        ? [field('Applied', mediumDate(record.dateCreated)), field('Processing', <ProcessingChip count={application.daysProcessing} difference={application.daysProcessing - application.averageProcessingTime} />), field('Average', average), field('Next candidate op', application.nextCandidateOp)]
        : [field('Applied', mediumDate(record.dateCreated)), field(record.state === ApplicationState.Accepted ? 'Accepted' : 'Rejected', mediumDate(record.dateAccepted)), field('Took', days(application.daysProcessed)), field('Average', average)];
    return <div className="pn rvp" data-testid="application-dates"><h3>Application</h3><div className="rvfa" style={{ gridTemplateColumns: `repeat(${columns},minmax(0,1fr))` }}>{fields}</div></div>;
}

export function CandidatePanel({ application, columns }: { application: DetailedApplication; columns: number }) {
    const { account } = application;
    return <div className="pn rvp" data-testid="candidate"><h3>Candidate</h3>
        <div className="rvf" style={{ gridTemplateColumns: `repeat(${columns},minmax(0,1fr))` }}>
            {field('Nationality', <><NationFlag nation={account.nation} />{account.nation ? countryName(account.nation) : '—'}</>)}
            {field('Date of birth', mediumDate(account.dob))}
            {field('Age', <span style={{ color: ageColour(application) }}>{ageText(application.age)}</span>)}
            {field('Found us through', account.reference || '—')}
            {field('Military experience', account.militaryExperience ? 'Yes' : 'No')}
        </div>
        <div className="lrow s56 p55 stack rvt"><small>Background</small><p>{account.background || '—'}</p></div>
    </div>;
}

export function ExperiencePanel({ application }: { application: DetailedApplication }) {
    const roles = application.account.rolePreferences ?? [];
    return <div className="pn rvp" data-testid="experience"><h3>Experience</h3><div>
        <div className="lrow s56 p55 stack rvt"><small>Arma experience</small><p>{application.account.armaExperience || '—'}</p></div>
        <div className="lrow s56 p55 stack rvt"><small>Previous units</small><p>{application.account.unitsExperience || '—'}</p></div>
        <div className="lrow s56 p55 stack rvt"><small>Role preferences</small>{roles.length ? <div className="rvch">{roles.map(role => <span key={role}>{role}</span>)}</div> : <p>None</p>}</div>
    </div></div>;
}
