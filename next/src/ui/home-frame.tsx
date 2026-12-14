import { home, navigation } from '../home-fixture';
import { type HomeSpec } from '../home-boards';
import { VersionPill, ViewingTag } from './profile-menu';

const applicantNav = [['home', 'Home'], ['info', 'About'], ['assignment', 'Application'], ['build', 'Modpack']];

export function Header({ spec }: { spec: HomeSpec }) {
    const open = spec.overlay === 'bell' || spec.overlay === 'bell-empty';
    const viewing = spec.overlay === 'viewing' || spec.overlay === 'stop';
    return <div className="vh-h" data-testid="header"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">{home.organisation}</span><span className="f" />{viewing ? <ViewingTag /> : null}{spec.overlay === 'version' ? <VersionPill /> : null}<a href="Home-2-Notifications.dc.html" className={open ? 'ic bell' : 'ic'}>{spec.overlay === 'bell' ? <>notifications<span className="bdg">2</span></> : 'notifications_none'}</a><a href="Home-4-Profile-menu.dc.html" className={viewing ? 'av qimp' : 'av'}>{viewing ? 'CW' : spec.kind === 'applicant' ? 'MR' : home.initials}</a></div>;
}

export function SideNav({ spec, active }: { spec: HomeSpec; active?: string }) {
    const viewNav = [['home', 'Home'], ['memory', 'Units'], ['public', 'Operations'], ['people', 'Personnel'], ['build', 'Modpack'], ['layers', 'Information']];
    const items = spec.nav === 'applicant' ? applicantNav : spec.nav === 'view' ? viewNav : navigation;
    const current = active ?? (spec.kind === 'loa' ? 'Personnel' : 'Home');
    return <nav className="vh-n" data-testid="side-nav">{items.map(([icon, name]) => <a className={name === current ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav>;
}
