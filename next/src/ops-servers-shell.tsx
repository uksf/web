import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import sand from './ops-servers-sand.json';
import { paintCanvas } from './ui/paint';
import './ui/ops-servers-reset.css';
import './ui/ops-servers-base.css';
import './ui/ops-servers-page.css';
import './ui/ops-servers-detail.css';
import './ui/ops-servers-small.css';

export type OpsLayout = 'desk' | 'wide' | 'tablet' | 'phone';
export type OpsTab = 'NPCs' | 'Servers';

const rail = [['home', 'Home', '/home'], ['memory', 'Units', '#units'], ['public', 'Operations', '/ops/servers'], ['people', 'Personnel', '#personnel'], ['person_add', 'Recruitment', '#recruitment'], ['call_split', 'Command', '#command'], ['settings', 'Admin', '#admin'], ['build', 'Modpack', '#modpack'], ['layers', 'Information', '#information']];
const phoneBar = [['home', 'Home', '/home'], ['public', 'Ops', '/ops/servers'], ['people', 'Personnel', '#personnel'], ['build', 'Modpack', '#modpack'], ['menu', 'More', '#more']];
const tabs: [string, string][] = [['Campaigns', '#campaigns'], ['AAR', '#aar'], ['Missions', '#missions'], ['NPCs', '/ops/npcs'], ['Servers', '/ops/servers']];

function SandCanvas({ phone, width, height }: { phone: boolean; width: number; height: number }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = phone ? sand.phone : sand.desk;
    useLayoutEffect(() => {
        if (ref.current) paintCanvas(ref.current, board);
    }, [board]);
    return <canvas ref={ref} data-ops-sand={phone ? 'phone' : 'desk'} width={width} height={height} style={{ width, height }} aria-hidden="true" />;
}

function Logo({ size }: { size: number }) {
    return <span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: size, height: size, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} />;
}

export function OpsServersTabs({ active, phone }: { active: OpsTab; phone: boolean }) {
    return <nav className="p1tabs">{phone ? <span className="tfd l"><i className="mi">chevron_left</i></span> : null}{tabs.map(([name, href]) => <a className={name === active ? 'on' : ''} href={href} key={name}>{name}</a>)}{phone ? <span className="tfd"><i className="mi">chevron_right</i></span> : null}</nav>;
}

export type OpsFrame = { layout: OpsLayout; width: number; height: number; classes: string[]; tab: OpsTab; strip?: ReactNode; overlay?: ReactNode };

export function OpsServersFrame({ frame, children }: { frame: OpsFrame; children: ReactNode }) {
    const phone = frame.layout === 'phone';
    const classes = [phone ? 'vp' : 'vh', 'ops-servers', `ops-${frame.layout}`, ...frame.classes].join(' ');
    const main = <main className="pg"><div className="ph"><div><h1>Operations</h1></div></div><OpsServersTabs active={frame.tab} phone={phone} />{frame.strip}{children}</main>;
    if (phone) return <div className={classes} data-px-host="" style={{ height: frame.height, '--ops-h': `${frame.height}px` } as CSSProperties}><div className="fx"><SandCanvas phone width={frame.width} height={frame.height} /></div><div className="gr" /><div className="vp-h"><Logo size={30} /><span className="t">UKSF</span><span className="f" /><a className="ic" href="#notifications">notifications_none</a><a className="av" href="#profile">JH</a></div>{main}<nav className="tbp">{phoneBar.map(([icon, name, href]) => <a className={name === 'Ops' ? 'on' : ''} href={href} key={name}><span className="i">{icon}</span><span>{name}</span></a>)}</nav>{frame.overlay}</div>;
    const size = { width: frame.width, height: frame.height, '--ops-h': `${frame.height}px`, '--ops-b': `${frame.height - 64}px` } as CSSProperties;
    return <div className={classes} data-px-host="" style={size}><div className="fx"><SandCanvas phone={false} width={frame.width} height={frame.height} /></div><div className="gr" /><div className="vh-h"><Logo size={36} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a className="ic" href="#notifications">notifications_none</a><a className="av" href="#profile">JH</a></div><div className="vh-b"><nav className="vh-n">{rail.map(([icon, name, href]) => <a className={name === 'Operations' ? 'on' : ''} href={href} key={name}><span className="i">{icon}</span>{name}</a>)}</nav>{main}</div>{frame.overlay}</div>;
}
