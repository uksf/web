import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sand } from '../../shell/sand';
import { zonedTime } from '../../time';
import { applicationStates, type Application } from './home-data';

const zones = [['Greenwich Mean Time', 'GMT', 'Europe/London'], ['Central European Time', 'CET', 'Europe/Berlin'], ['US Eastern Standard Time', 'EST', 'America/New_York']] as const;

export function useNow(): Date {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);
    return now;
}

export function HeroFrame({ phone, guest, children, corner }: { phone: boolean; guest?: boolean; children: React.ReactNode; corner?: React.ReactNode }) {
    return <section className="hero pn" data-testid="hero"><Sand name={phone ? (guest ? 'phone-guest' : 'phone') : 'home'} className="app-hero-sand" /><div className="scrim" /><div className="tx">{children}</div>{corner}</section>;
}

export function MemberHero({ phone, noOp = false }: { phone: boolean; noOp?: boolean }) {
    const now = useNow();
    return <HeroFrame phone={phone}>
        <div className="k">{noOp ? 'No main op scheduled · Your local time' : 'Your local time'}</div>
        <h1><time dateTime={now.toISOString()}>{zonedTime(now, 'Local')}</time></h1>
        <div className="meta app-zones">{zones.map(([name, short, zone]) => <span key={short} title={name}><b>{short}</b> · {zonedTime(now, zone, true)}</span>)}</div>
        {noOp ? <div className="cta"><Link className="btn q" to="/operations/campaigns">Past campaigns</Link></div> : null}
    </HeroFrame>;
}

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
        <div className="steps"><span className="done"><i />{submitted}</span><span className={accepted || rejected ? 'done' : 'now'}><i />Recruiter review</span><span className={accepted ? 'done' : ''}><i />{rejected ? 'Rejected' : 'Accepted'}</span></div>
        {accepted || rejected ? null : <p className="pt">A recruiter will contact you on TeamSpeak or Discord. Install the modpack while you wait</p>}
        <div className="cta"><Link className="btn" to="/application">View application</Link><Link className="btn q" to="/modpack/guide">Modpack guide</Link></div>
    </HeroFrame>;
}
