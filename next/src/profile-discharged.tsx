import { Fragment, type CSSProperties } from 'react';
import { Flag } from './profile-applicant';
import { ParticleCanvas } from './particle-canvas';

const navigation = [['home', 'Home', '/home'], ['memory', 'Units', '/units'], ['public', 'Operations', '/operations'], ['people', 'Personnel', '/personnel'], ['person_add', 'Recruitment', '/recruitment'], ['call_split', 'Command', '/command'], ['settings', 'Admin', '/admin'], ['build', 'Modpack', '/modpack'], ['layers', 'Information', '/information']];
const events = [
    ['2026', 'logout', 'Discharged', 'Inactive for three months', '12 Jun', 'var(--discharged)'],
    ['', 'military_tech', 'Promoted to Corporal', 'Section command course passed', '6 Jun', 'var(--gold)'],
    ['', 'badge', 'Assigned as Section 2iC', 'Steady performance on operations', '6 Jun', 'var(--train)'],
    ['2024', 'military_tech', 'Promoted to Lance Corporal', 'Ready for fire team command', '2 Nov', 'var(--gold)'],
    ['2023', 'swap_horiz', 'Transferred to Air Troop, Sabre Squadron', 'Passed basic training', '19 Aug', 'var(--ok)'],
    ['', 'how_to_reg', 'Accepted into UKSF', 'Application accepted', '9 Mar', 'var(--ok)'],
];

export function ProfileDischarged({ publicView = false }: { publicView?: boolean }) {
    return <div className="vh" data-px-host><div className="fx"><ParticleCanvas board="discharged-page" frame={{ width: 1440, height: 900 }} /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a href="/notifications" className="ic">notifications_none</a><a href="/home/phone-profile-menu" className="av">JH</a></div><div className="vh-b"><nav className="vh-n">{navigation.map(([icon, title, href]) => <a href={href} key={title}><span className="i">{icon}</span>{title}</a>)}</nav><main className="pg"><section className="pn band lft" data-band><ParticleCanvas board="discharged-band" /><div className="scrim" /><div className="bt"><div className="id"><Flag /><div><div className="k dis">Discharged</div><h1>Sam Whitlock</h1><p className="dsb">{publicView ? 'Discharged 12 Jun 2026' : 'Discharged 12 Jun 2026 · Inactive for three months'}</p></div></div></div></section><div className="cols"><div className="col"><section className="pn rs"><h2>Service history</h2><div className="tlh">{events.map(([year, icon, title, detail, date, color]) => <Fragment key={title}>{year && <div className="yr">{year}</div>}<div className="ev" style={{ '--kc': color } as CSSProperties}><i>{icon}</i><div className="tx"><b>{title}</b>{!publicView && <span>{detail}</span>}</div><em>{date}</em></div></Fragment>)}</div></section></div><div className="col">{!publicView && <section className="pn"><div className="dh"><h2>Details</h2></div><dl className="dl"><dt>Email</dt><dd>sam.whitlock@example.com</dd><dt>Steam ID</dt><dd>76561198000000000</dd></dl><a href="/recruitment/application" className="lnk"><i>assignment</i>View application in Recruitment<i>chevron_right</i></a></section>}</div></div></main></div></div>;
}
