import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sand, toneColours, type SandTone } from '../../../ui/sand';
import type { MissionAo } from './home-schedule';
import { Skeleton, words } from '../../skeleton';
import { zonedTime } from '../../time';
import { applicationStates, type Application } from './home-data';

const zones = [['en-GB', 'Europe/London'], ['en-GB', 'Europe/Berlin'], ['en-US', 'America/New_York']] as const;

function zoneName(now: Date, locale: string, timeZone: string, style: 'short' | 'long'): string {
    const parts = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: style }).formatToParts(now);
    return parts.find(part => part.type === 'timeZoneName')?.value ?? timeZone;
}

export function useNow(): Date {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);
    return now;
}

const mono = 'JetBrains Mono,monospace';

function AoMarker({ marker, tone }: { marker: MissionAo; tone: SandTone }) {
    const colour = toneColours[tone];
    return <svg className="app-ao" viewBox="0 0 880 764" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Objective ${marker.name}${marker.grid ? `, grid ${marker.grid}` : ''}`}>
        <circle cx="440" cy="382" r="24" fill="none" stroke={colour} strokeOpacity="0.45" />
        <circle cx="440" cy="382" r="10" fill="none" stroke={colour} strokeWidth="2.5" />
        <circle cx="440" cy="382" r="3" fill={colour} />
        <rect x="470" y="362" width="180" height="40" rx="4" fill="#0b0a08" fillOpacity="0.8" />
        <text x="480" y="379" fill={colour} fontFamily={mono} fontSize="13" fontWeight="700">{marker.name}</text>
        {marker.grid ? <text x="480" y="395" fill="#f5f0e6" fontFamily={mono} fontSize="12">GR {marker.grid}</text> : null}
    </svg>;
}

export type HeroFrameProps = { phone: boolean; guest?: boolean; children: React.ReactNode; corner?: React.ReactNode; ao?: MissionAo | null; tone?: SandTone | null };

export function HeroFrame({ phone, guest, children, corner, ao, tone = 'main' }: HeroFrameProps) {
    const marker = ao && ao.source !== 4 && tone ? ao : null;
    return <section className={`hero pn${guest ? ' guest' : ''}`} data-testid="hero">
        <Sand name={phone ? (guest ? 'phone-guest' : 'phone') : 'home'} tone={guest || !tone ? undefined : tone} className="app-hero-sand" />
        {marker && tone ? <AoMarker marker={marker} tone={tone} /> : null}
        <div className="scrim" /><div className="tx">{children}</div>{corner}
    </section>;
}

function LocalTime({ noOp }: { noOp: boolean }) {
    const now = useNow();
    return <>
        <div className="k">{noOp ? 'No main op scheduled · Your local time' : 'Your local time'}</div>
        <h1><time dateTime={now.toISOString()}>{zonedTime(now, 'Local')}</time></h1>
        <div className="meta app-zones">{zones.map(([locale, zone]) => <span key={zone} title={zoneName(now, locale, zone, 'long')}>
            <b>{zoneName(now, locale, zone, 'short')}</b> · {zonedTime(now, zone, true)}
        </span>)}</div>
        {noOp ? <div className="cta"><Link className="btn q" to="/operations/campaigns">Past campaigns</Link></div> : null}
    </>;
}

function OpPlaceholder({ phone }: { phone: boolean }) {
    return <Skeleton label="Loading operations">
        <div className="k">{words(18)}</div>
        <h1>{words(8)}</h1>
        <div className="meta"><span>{words(14)}</span><span>{words(12)}</span></div>
        {phone ? <div className="meta app-meta-line"><span>{words(16)}</span></div> : null}
        <div className="cta"><span className="btn gd">{words(12)}</span></div>
    </Skeleton>;
}

export const loadingHero = (phone: boolean): HeroFrameProps => ({ phone, tone: null, children: <OpPlaceholder phone={phone} /> });

export const memberHero = (phone: boolean, noOp = false): HeroFrameProps => ({ phone, tone: null, children: <LocalTime noOp={noOp} /> });

export function GuestHero({ phone }: { phone: boolean }) {
    return <HeroFrame phone={phone} guest>
        <div className="k">Arma 3 realism community</div>
        <h1>Join UKSF</h1>
        <p className="pt">Immersive, mature teamwork with high standards. Airborne, waterborne and mobility teams, aviation and full training</p>
        <div className="meta"><span><b>Main ops</b> Saturday evenings</span><span><b>Training</b> Wednesday evenings</span></div>
        <div className="cta"><Link className="btn" to="/application">Apply to join</Link><Link className="btn q" to="/information/about">About UKSF</Link></div>
    </HeroFrame>;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

export function ApplicantHero({ phone, application }: { phone: boolean; application: Application }) {
    const accepted = application.state === applicationStates.accepted;
    const rejected = application.state === applicationStates.rejected;
    const submitted = application.dateCreated ? `Submitted ${dateFormat.format(new Date(application.dateCreated))}` : 'Submitted';
    return <HeroFrame phone={phone}>
        <div className="k">Your application</div>
        <h1>{accepted ? 'Accepted' : rejected ? 'Not accepted' : 'Under review'}</h1>
        <div className="steps">
            <span className="done"><i />{submitted}</span>
            <span className={accepted || rejected ? 'done' : 'now'}><i />Recruiter review</span>
            <span className={accepted ? 'done' : ''}><i />{rejected ? 'Rejected' : 'Accepted'}</span>
        </div>
        {accepted || rejected ? null : <p className="pt">A recruiter will contact you on TeamSpeak or Discord. Install the modpack while you wait</p>}
        <div className="cta"><Link className="btn" to="/application">View application</Link><Link className="btn q" to="/modpack/guide">Modpack guide</Link></div>
    </HeroFrame>;
}
