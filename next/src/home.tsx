import { type CSSProperties } from 'react';
import { homeSpec, type HomeSpec } from './home-boards';
import { home } from './home-fixture';
import { BellPanel } from './ui/bell-panel';
import { Community } from './ui/community';
import { Funding } from './ui/funding';
import { Header, SideNav } from './ui/home-frame';
import { Hero } from './ui/hero';
import { LoaPage } from './ui/loa-page';
import { ParticleCanvas } from './particle-canvas';
import { PhoneHome } from './ui/phone-home';
import { ProfileMenu } from './ui/profile-menu';
import { Week } from './ui/week';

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
