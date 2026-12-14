import type { ReactNode } from 'react';
import { Flag } from './profile-applicant';
import { ParticleCanvas } from './particle-canvas';
import { ProfileMineMain } from './profile-mine-main';
import { ProfileMineSide } from './profile-mine-side';
import { ProfileMemberSide } from './profile-member-side';
import { ProfilePhone } from './profile-phone';

const navigation = [['home','Home','/home'],['memory','Units','/units'],['public','Operations','/operations'],['people','Personnel','/personnel'],['person_add','Recruitment','/recruitment'],['call_split','Command','/command'],['settings','Admin','/admin'],['build','Modpack','/modpack'],['layers','Information','/information']];

export function ProfileMine({ member = false, publicView = false, dialog, passkeysUnsupported = false }: { member?: boolean; publicView?: boolean; dialog?: ReactNode; passkeysUnsupported?: boolean }) {
    if (!member && !dialog && !passkeysUnsupported && typeof window !== 'undefined' && window.matchMedia('(max-width: 599px)').matches) return <ProfilePhone />;
    const board = dialog ? 'dialog' : member ? 'member' : 'mine';
    return <div className={`vh profile-mine${member ? ' profile-member' : ''}${dialog ? ' profile-dialog' : ''}`} data-px-host><div className="fx"><ParticleCanvas board={`${board}-page`} frame={{ width: 1440, height: dialog ? 1000 : member ? 2340 : 2900 }} /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a href="/notifications" className="ic">notifications_none</a><a href="/home/phone-profile-menu" className="av">JH</a></div><div className="vh-b"><nav className="vh-n">{navigation.map(([icon,title,href]) => <a href={href} key={title}><span className="i">{icon}</span>{title}</a>)}</nav><main className="pg"><section className="pn band lft" data-band><ParticleCanvas board={`${board}-band`} /><div className="scrim" /><div className="bt"><div className="id"><Flag /><div><div className="k">{member ? 'Corporal' : 'Squadron Leader'}</div><h1>{member ? 'Sam Whitlock' : 'James Hartley'}</h1><div className="sub">{member ? 'Air Troop · Section 2iC' : 'Joint Special Forces Aviation Wing · Commanding Officer JSFAW'}</div></div></div></div></section><div className="cols"><ProfileMineMain member={member} publicView={publicView} />{member ? <ProfileMemberSide publicView={publicView} /> : <ProfileMineSide passkeysUnsupported={passkeysUnsupported} />}</div></main></div>{dialog}</div>;
}
