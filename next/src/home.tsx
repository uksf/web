import { type CSSProperties, type ReactNode } from 'react';
import { home, navigation, events, teams } from './home-fixture';
import { ParticleCanvas } from './particle-canvas';

function Header() {
    return <div className="vh-h" data-testid="header"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">{home.organisation}</span><span className="f" /><a href="Home-2-Notifications.dc.html" className="ic">notifications_none</a><a href="Home-4-Profile-menu.dc.html" className="av">{home.initials}</a></div>;
}

function SideNav() {
    return <nav className="vh-n" data-testid="side-nav">{navigation.map(([icon, name], index) => <a className={index === 0 ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav>;
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
    return <div className={`pn ${className}`}>{children}</div>;
}

function Button({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
    return <span className={quiet ? 'btn q sm' : 'btn'}>{children}</span>;
}

function Chip({ children }: { children: ReactNode }) {
    return <span className="n">{children}</span>;
}

function Hero() {
    return <section className="hero pn" data-testid="hero"><ParticleCanvas board="home" /><svg className="ov" width="880" height="764" viewBox="0 0 880 764" aria-hidden="true"><circle cx="538" cy="345" r="24" fill="none" stroke="#fec400" strokeOpacity="0.45" /><circle cx="538" cy="345" r="10" fill="none" stroke="#fec400" strokeWidth="2.5" /><circle cx="538" cy="345" r="3" fill="#fec400" /><rect x="568" y="325" width="128" height="40" rx="4" fill="#0b0a08" fillOpacity="0.8" /><text x="578" y="342" fill="#fec400" fontFamily="JetBrains Mono,monospace" fontSize="13" fontWeight="700">OBJ KESTREL</text><text x="578" y="358" fill="#f5f0e6" fontFamily="JetBrains Mono,monospace" fontSize="12">GR 4521 7783</text></svg><div className="scrim" /><div className="tx"><div className="k">Next main op · {home.operation.campaign}</div><h1>{home.operation.title}</h1><div className="meta"><span><b>{home.operation.date}</b> · {home.operation.time}</span><span>{home.operation.area}</span><span>{home.operation.server}</span></div><div className="cta"><Button>Read the WARNO</Button></div></div><div className="cd"><b>{home.operation.countdown}</b><span className="k">until start</span></div></section>;
}

function Week() {
    return <Card><h2>The week ahead</h2><div className="tls">{events.map(event => <div key={event.day} className={`tl${event.name ? '' : ' empty'}${event.today ? ' today' : ''}`} style={event.colour ? { '--kc': event.colour } as CSSProperties : undefined}><span className="d">{event.day}</span><i className="pt" /><span className="n">{event.name ? <><b>{event.name}</b><small>{event.detail}</small></> : 'Nothing on'}</span></div>)}</div></Card>;
}

function Funding() {
    return <Card className="fd"><h2>Server funding</h2><div className="fv"><b>{home.funding.raised}</b><span>{`of ${home.funding.target} this month`}</span><i>{home.funding.percent}</i></div><div className="fb"><s style={{ width: home.funding.percent }} /></div><div className="fm"><small>{`Covered by members · ${home.funding.remaining}`}</small><Button quiet><svg className="pp" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86m6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z" /></svg>Donate</Button></div></Card>;
}

function Community({ name, icon, count, children }: { name: string; icon: string; count: string; children?: ReactNode }) {
    return <Card className="cm"><div className="cr"><span className="ci">{icon}</span><span className="cn"><b>{name}</b><small>{count} online</small></span><Button quiet>{name === 'Discord' ? 'Open' : 'Join'}</Button></div>{children}</Card>;
}

function Sidebar() {
    return <aside className="side" data-testid="sidebar"><section className="pn tdc"><h2>Action needed<Chip>2</Chip></h2>{home.actions.map(([icon, text]) => <div className="nd" key={text}><span className="tdi">{icon}</span><b>{text}</b><span className="tdi ch">chevron_right</span></div>)}</section><Week /><Funding /><Community name="Discord" icon="forum" count={home.discord} /><Community name="TeamSpeak" icon="headset_mic" count={home.teamSpeak}><div className="tgs"><div className="ta-split">{teams.map(([title, ...names]) => <div className="tg" key={title}><small>{title}</small>{names.map(name => <span key={name}>{name}</span>)}</div>)}</div></div></Community></aside>;
}

export function Home() {
    return <div className="vh" data-testid="home"><div className="fx"><ParticleCanvas board="page" /></div><div className="gr" /><Header /><div className="vh-b"><SideNav /><main className="vh-m"><Hero /><Sidebar /></main></div></div>;
}
