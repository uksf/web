import { type CSSProperties, type ReactNode } from 'react';
import { homeSpec, type HomeSpec } from './home-boards';
import { home, navigation, events, teams } from './home-fixture';
import { ParticleCanvas } from './particle-canvas';
import { BellPanel } from './ui/bell-panel';
import { LoaPage } from './ui/loa-page';
import { PhoneHome } from './ui/phone-home';
import { ProfileMenu, VersionPill, ViewingTag } from './ui/profile-menu';

const applicantNav = [['home', 'Home'], ['info', 'About'], ['assignment', 'Application'], ['build', 'Modpack']];

function Header({ spec }: { spec: HomeSpec }) {
    const open = spec.overlay === 'bell' || spec.overlay === 'bell-empty';
    const viewing = spec.overlay === 'viewing' || spec.overlay === 'stop';
    return <div className="vh-h" data-testid="header"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">{home.organisation}</span><span className="f" />{viewing ? <ViewingTag /> : null}{spec.overlay === 'version' ? <VersionPill /> : null}<a href="Home-2-Notifications.dc.html" className={open ? 'ic bell' : 'ic'}>{spec.overlay === 'bell' ? <>notifications<span className="bdg">2</span></> : 'notifications_none'}</a><a href="Home-4-Profile-menu.dc.html" className={viewing ? 'av qimp' : 'av'}>{viewing ? 'CW' : spec.kind === 'applicant' ? 'MR' : home.initials}</a></div>;
}

function SideNav({ spec }: { spec: HomeSpec }) {
    const viewNav = [['home', 'Home'], ['memory', 'Units'], ['public', 'Operations'], ['people', 'Personnel'], ['build', 'Modpack'], ['layers', 'Information']];
    const items = spec.nav === 'applicant' ? applicantNav : spec.nav === 'view' ? viewNav : navigation;
    const active = spec.kind === 'loa' ? 'Personnel' : 'Home';
    return <nav className="vh-n" data-testid="side-nav">{items.map(([icon, name]) => <a className={name === active ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav>;
}

function Button({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
    return <span className={quiet ? 'btn q sm' : 'btn'}>{children}</span>;
}

function Hero({ spec }: { spec: HomeSpec }) {
    if (spec.hero === 'training') return <section className="hero pn" data-testid="hero"><ParticleCanvas board="home" /><div className="scrim" /><div className="tx"><div className="k">No main op scheduled · Next up</div><h1>CQB refresher</h1><div className="meta"><span><b style={{ color: 'var(--train)' }}>Training</b></span><span>Wed 4 Nov · 19:30</span><span>Basic Training Unit</span></div><div className="cta"><span className="btn q">Past campaigns</span></div></div></section>;
    if (spec.hero === 'applicant') return <section className="hero pn" data-testid="hero"><ParticleCanvas board="home" /><div className="scrim" /><div className="tx"><div className="k">Your application</div><h1>Under review</h1><div className="steps"><span className="done"><i />Submitted 2 Nov</span><span className="now"><i />Recruiter review</span><span><i />Accepted</span></div><p className="pt">A recruiter will contact you on TeamSpeak or Discord. Install the modpack while you wait</p><div className="cta"><Button>View application</Button><span className="btn q">Modpack guide</span></div></div></section>;
    const live = spec.hero === 'live';
    return <section className="hero pn" data-testid="hero"><ParticleCanvas board="home" /><svg className="ov" width="880" height="764" viewBox="0 0 880 764" aria-hidden="true"><circle cx="538" cy="345" r="24" fill="none" stroke="#fec400" strokeOpacity="0.45" /><circle cx="538" cy="345" r="10" fill="none" stroke="#fec400" strokeWidth="2.5" /><circle cx="538" cy="345" r="3" fill="#fec400" /><rect x="568" y="325" width="128" height="40" rx="4" fill="#0b0a08" fillOpacity="0.8" /><text x="578" y="342" fill="#fec400" fontFamily="JetBrains Mono,monospace" fontSize="13" fontWeight="700">OBJ KESTREL</text><text x="578" y="358" fill="#f5f0e6" fontFamily="JetBrains Mono,monospace" fontSize="12">GR 4521 7783</text></svg><div className="scrim" /><div className="tx"><div className="k">{live ? 'Live now · Operation Iron Wake' : `Next main op · ${home.operation.campaign}`}</div><h1>{home.operation.title}</h1><div className="meta">{live ? <><span><b>Started</b> · {home.operation.time}</span><span>AO Kestrel Ridge</span><span>Altis</span></> : spec.layout === 'tablet' ? <><span><b>{home.operation.date}</b> · {home.operation.time}</span><span>AO Kestrel Ridge</span><span>Altis</span></> : <><span><b>{home.operation.date}</b> · {home.operation.time}</span><span>{home.operation.area}</span><span>{home.operation.server}</span></>}</div>{spec.layout === 'tablet' && !live ? <div className="meta" style={{ marginTop: 6 }}>UKSF Main server</div> : null}<div className="cta">{live ? <Button>Join TeamSpeak</Button> : <Button>Read the WARNO</Button>}</div></div><div className={live ? 'cd live' : 'cd'}>{live ? <b><i />Live</b> : <b>{home.operation.countdown}</b>}<span className="k">{live ? '1h 12m in' : 'until start'}</span></div></section>;
}

function Week({ quietSaturday = false }: { quietSaturday?: boolean }) {
    const days = quietSaturday ? events.map(event => event.day === 'Sat 7' ? { day: 'Sat 7' } : event) : events;
    return <div className="pn"><h2>The week ahead</h2><div className="tls">{days.map(event => <div key={event.day} className={`tl${event.name ? '' : ' empty'}${event.today ? ' today' : ''}`} style={event.colour ? { '--kc': event.colour } as CSSProperties : undefined}><span className="d">{event.day}</span><i className="pt" /><span className="n">{event.name ? <><b>{event.name}</b><small>{event.detail}</small></> : 'Nothing on'}</span></div>)}</div></div>;
}

const fundingStates = {
    short: { raised: home.funding.raised, percent: home.funding.percent, width: home.funding.percent, note: `Covered by members · ${home.funding.remaining}`, ok: false },
    start: { raised: '£10', percent: '10%', width: '10%', note: 'Covered by members · 29 days left', ok: false },
    met: { raised: '£100', percent: '100%', width: '100%', note: '14 of you covered December. Thanks!', ok: true },
    over: { raised: '£123', percent: '123%', width: '100%', note: '17 of you covered December. Thanks!', ok: true },
};

function Funding({ state = 'short' }: { state?: keyof typeof fundingStates }) {
    const card = fundingStates[state];
    return <div className={card.ok ? 'pn fd ok' : 'pn fd'}><h2>Server funding</h2><div className="fv"><b>{card.raised}</b><span>{`of ${home.funding.target} this month`}</span><i>{card.percent}</i></div><div className="fb"><s style={{ width: card.width }} /></div><div className="fm"><small>{card.note}</small><Button quiet><svg className="pp" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86m6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z" /></svg>Donate</Button></div></div>;
}

function Community({ spec }: { spec: HomeSpec }) {
    return <><div className="pn cm"><div className="cr"><span className="ci">forum</span><span className="cn"><b>Discord</b><small>{home.discord} online</small></span><Button quiet>Open</Button></div></div><div className="pn cm"><div className="cr"><span className="ci">headset_mic</span><span className="cn"><b>TeamSpeak</b><small>{spec.teamspeak ? `${home.teamSpeak} online` : 'Nobody on'}</small></span><Button quiet>Join</Button></div>{spec.teamspeak ? <div className="tgs"><div className="ta-split">{teams.map(([title, ...names]) => <div className="tg" key={title}><small>{title}</small>{names.map(name => <span key={name}>{name}</span>)}</div>)}</div></div> : <div className="tgs" />}</div></>;
}

function Sidebar({ spec }: { spec: HomeSpec }) {
    if (spec.funding === 'states') return <aside className="side" data-testid="sidebar"><div className="stl">Part way through the month</div><Funding state="short" /><div className="stl">Start of the month</div><Funding state="start" /><div className="stl">Target reached</div><Funding state="met" /><div className="stl">Over the target</div><Funding state="over" /></aside>;
    return <aside className="side" data-testid="sidebar">{spec.action === 'list' ? <section className="pn tdc"><h2>Action needed<span className="n">2</span></h2>{home.actions.map(([icon, text]) => <div className="nd" key={text}><span className="tdi">{icon}</span><b>{text}</b><span className="tdi ch">chevron_right</span></div>)}</section> : spec.action === 'clear' ? <section className="pn tdc"><h2>Action needed</h2><div className="td ok"><span className="tdi">task_alt</span><span className="tdt"><b>No action needed</b></span></div></section> : null}<Week quietSaturday={spec.hero === 'training'} /><Funding /><Community spec={spec} /></aside>;
}

function Desk({ spec }: { spec: HomeSpec }) {
    const framed = spec.id !== 'Home-1-Home';
    return <div className={framed ? 'vh frame' : 'vh'} data-testid="home" style={framed ? { '--frame-h': `${spec.frameH}px`, '--body-h': `${spec.bodyH}px` } as CSSProperties : undefined}><div className="fx"><ParticleCanvas board={spec.sand} frame={{ width: spec.sandW, height: spec.sandH }} /></div><div className="gr" /><Header spec={spec} />{spec.overlay === 'bell' ? <BellPanel /> : null}{spec.overlay === 'bell-empty' ? <BellPanel empty /> : null}{spec.overlay === 'profile' || spec.overlay === 'stop' ? <ProfileMenu stop={spec.overlay === 'stop'} /> : null}<div className="vh-b"><SideNav spec={spec} /><main className="vh-m">{spec.hero === 'live' ? <section className="lb"><i /><b>Iron Wake 2 is live</b><span>Started 19:30 · 24 on TeamSpeak</span><span className="f" /><span className="btn sm">Join TeamSpeak</span></section> : null}<Hero spec={spec} /><Sidebar spec={spec} /></main></div></div>;
}

export function Home({ id = 'Home-1-Home' }: { id?: string }) {
    const spec = homeSpec(id);
    if (spec.kind === 'loa') return <LoaPage spec={spec} />;
    if (spec.layout === 'phone') return <PhoneHome spec={spec} />;
    return <Desk spec={spec} />;
}
