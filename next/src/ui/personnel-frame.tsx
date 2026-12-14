import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { home, navigation } from '../home-fixture';
import sand from '../personnel-sand.json';
import { paintCanvas, type SandBoard } from './paint';

export type Layout = 'desktop' | 'tablet' | 'phone';
export type PersonnelTab = 'roster' | 'loas' | 'discharges';
export type Frame = { layout: Layout; width: number; height: number; page: number; sand: keyof typeof sand };

const routes: Record<string, string> = { Home: '/home', Units: '/units', Operations: '/operations', Personnel: '/personnel/roster', Recruitment: '/recruitment', Command: '/command', Admin: '/admin', Modpack: '/modpack', Information: '/information' };
const tabs: [PersonnelTab, string][] = [['roster', 'Roster'], ['loas', 'LOAs'], ['discharges', 'Discharges']];
const phoneNav = [['home', 'Home', '/home'], ['public', 'Ops', '/operations'], ['people', 'Personnel', '/personnel/roster'], ['build', 'Modpack', '/modpack'], ['menu', 'More', '/information']];
const logo = (size: number): CSSProperties => ({ display: 'inline-block', width: size, height: size, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' });

function Sand({ frame }: { frame: Frame }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = (sand as Record<string, SandBoard>)[frame.sand];
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, board); }, [board]);
    return <canvas ref={ref} data-personnel-sand={frame.sand} width={board.w} height={board.h} aria-hidden="true" style={{ width: frame.width, height: frame.height }} />;
}

function Page({ tab, children }: { tab: PersonnelTab; children: ReactNode }) {
    return <main className="pg"><div className="ph"><div><h1>Personnel</h1></div></div><nav className="p1tabs">{tabs.map(([id, name]) => <a href={`/personnel/${id}`} className={id === tab ? 'on' : ''} key={id}>{name}</a>)}</nav><div className="p1body">{children}</div></main>;
}

export function PersonnelFrame({ frame, tab, kind, overlay, children }: { frame: Frame; tab: PersonnelTab; kind: string; overlay?: ReactNode; children: ReactNode }) {
    if (frame.layout === 'phone') return <div className={`vp pers ${kind}`} data-px-host style={{ height: frame.height }}><div className="fx"><Sand frame={frame} /></div><div className="gr" /><div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={logo(30)} /><span className="t">UKSF</span><span className="f" /><a href="/notifications" className="ic">notifications_none</a><a href="/profile" className="av">{home.initials}</a></div><Page tab={tab}>{children}</Page>{overlay}<nav className="tbp">{phoneNav.map(([icon, name, href]) => <a href={href} className={name === 'Personnel' ? 'on' : ''} key={name}><span className="i">{icon}</span><span>{name}</span></a>)}</nav></div>;
    return <div className={`vh pers ${kind}`} data-px-host style={{ '--page-w': `${frame.width}px`, '--page-h': `${frame.page}px` } as CSSProperties}><div className="fx"><Sand frame={frame} /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={logo(36)} /><span className="t">{home.organisation}</span><span className="f" /><a href="/notifications" className="ic">notifications_none</a><a href="/profile" className="av">{home.initials}</a></div><div className="vh-b"><nav className="vh-n">{navigation.map(([icon, name]) => <a href={routes[name]} className={name === 'Personnel' ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav><Page tab={tab}>{children}</Page>{overlay}</div></div>;
}
