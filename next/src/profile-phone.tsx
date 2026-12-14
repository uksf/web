import { Flag } from './profile-applicant';
import { ParticleCanvas } from './particle-canvas';
import { ProfileMineMain } from './profile-mine-main';
import { ProfileMineSide } from './profile-mine-side';

const tabs = [['home', 'Home', '/home'], ['public', 'Ops', '/operations'], ['people', 'Personnel', '/personnel'], ['build', 'Modpack', '/modpack'], ['menu', 'More', '/information']] as const;

export function ProfilePhone() {
    return <div className="vp profile-phone" data-px-host style={{ height: 4640 }}><div className="fx"><ParticleCanvas board="phone-profile-page" frame={{ width: 375, height: 4640 }} /></div><div className="gr" /><div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 30, height: 30, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">UKSF</span><span className="f" /><a href="/notifications" className="ic">notifications_none</a><a href="/home/phone-profile-menu" className="av">JH</a></div><main className="pg"><section className="pn band lft" data-band><ParticleCanvas board="phone-profile-band" /><div className="scrim" /><div className="bt"><div className="id"><Flag /><div><div className="k">Squadron Leader</div><h1>James Hartley</h1><div className="sub">Joint Special Forces Aviation Wing · Commanding Officer JSFAW</div></div></div></div></section><ProfileMineSide phone /><ProfileMineMain phone /></main><nav className="tbp">{tabs.map(([icon, name, href]) => <a href={href} key={name}><span className="i">{icon}</span><span>{name}</span></a>)}</nav></div>;
}
