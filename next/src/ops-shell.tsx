import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import sand from './ops-missions-sand.json';
import { paintCanvas } from './ui/paint';
import './ui/ops-shell.css';

export type OpsTab = 'Campaigns' | 'AAR' | 'Missions' | 'NPCs' | 'Servers';
export type OpsFamily = 'opc' | 'opm' | 'opp';

const tabs: [OpsTab, string][] = [['Campaigns', 'Ops-01-Campaigns.dc.html'], ['AAR', 'Ops-11-AAR.dc.html'], ['Missions', 'Ops-12-Missions.dc.html'], ['NPCs', 'Ops-14-NPCs.dc.html'], ['Servers', 'Ops-17-Servers.dc.html']];

const sections: [string, string, string][] = [
    ['home', 'Home', 'Home-1-Home.dc.html'], ['memory', 'Units', 'Units-1-ORBAT.dc.html'], ['public', 'Operations', 'Ops-01-Campaigns.dc.html'],
    ['people', 'Personnel', 'Pers-1-Roster.dc.html'], ['person_add', 'Recruitment', 'Rec-1-Recruitment.dc.html'], ['call_split', 'Command', 'Cmd-01-Requests.dc.html'],
    ['settings', 'Admin', 'Admin-1-Audit.dc.html'], ['build', 'Modpack', 'Mod-1-Guide.dc.html'], ['layers', 'Information', 'Info-1-Areas.dc.html'],
];

const logo: CSSProperties = { display: 'inline-block', width: 36, height: 36, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' };

export function OpsSand({ width, height, phone = false }: { width: number; height: number; phone?: boolean }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const data = phone ? sand.phone : sand.desk;
    useLayoutEffect(() => {
        if (ref.current) paintCanvas(ref.current, data);
    }, [data]);
    return <canvas ref={ref} data-ops-sand={phone ? 'phone' : 'desk'} width={width} height={height} style={{ width, height }} aria-hidden="true" />;
}

export function OpsTabs({ active }: { active: OpsTab }) {
    return <nav className="p1tabs">{tabs.map(([name, href]) => <a href={href} className={name === active ? 'on' : ''} key={name}>{name}</a>)}</nav>;
}

export function OpsFrame({ family, variant, width, height, sandHeight = height, body = height - 64, tab, children, overlay }: { family: OpsFamily; variant: string; width: number; height: number; sandHeight?: number; body?: number; tab: OpsTab; children: ReactNode; overlay?: ReactNode }) {
    return (
        <div id="ops-root" className={`vh ${family} ${variant}`} style={{ '--ops-w': `${width}px`, '--ops-h': `${height}px`, '--ops-b': `${body}px` } as CSSProperties}>
            <div className="fx"><OpsSand width={width} height={sandHeight} /></div>
            <div className="gr" />
            <div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={logo} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a href="Home-2-Notifications.dc.html" className="ic">notifications_none</a><a href="Home-4-Profile-menu.dc.html" className="av">JH</a></div>
            {overlay}
            <div className="vh-b">
                <nav className="vh-n">{sections.map(([icon, name, href]) => <a href={href} className={name === 'Operations' ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav>
                <main className="pg"><div className="ph"><div><h1>Operations</h1></div></div><OpsTabs active={tab} />{children}</main>
            </div>
        </div>
    );
}

const phoneTabs: [OpsTab, string][] = [['Campaigns', 'Mobile-17-Phone-Campaigns.dc.html'], ['AAR', 'Ops-11-AAR.dc.html'], ['Missions', 'Mobile-88-Phone-Missions.dc.html'], ['NPCs', 'Mobile-89-Phone-NPCs.dc.html'], ['Servers', 'Mobile-92-Phone-Servers.dc.html']];

const phoneSections: [string, string, string][] = [['home', 'Home', 'Mobile-12-Phone-Home.dc.html'], ['public', 'Ops', 'Mobile-17-Phone-Campaigns.dc.html'], ['people', 'Personnel', 'Mobile-19-Phone-Roster.dc.html'], ['build', 'Modpack', 'Mobile-75-Phone-Guide.dc.html'], ['menu', 'More', 'Info-1-Areas.dc.html']];

const phoneLogo: CSSProperties = { ...logo, width: 30, height: 30 };

export function OpsPhoneFrame({ variant, height, tab, children, overlay }: { variant: string; height: number; tab: OpsTab; children: ReactNode; overlay?: ReactNode }) {
    return (
        <div id="ops-root" className={`vp opp ${variant}`} style={{ height }}>
            <div className="fx"><OpsSand width={375} height={height} phone /></div>
            <div className="gr" />
            <div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={phoneLogo} /><span className="t">UKSF</span><span className="f" /><a href="Mobile-16-Phone-Notifications.dc.html" className="ic">notifications_none</a><a href="Mobile-124-Phone-Profile-menu.dc.html" className="av">JH</a></div>
            {overlay}
            <main className="pg">
                <div className="ph"><div><h1>Operations</h1></div></div>
                <nav className="p1tabs"><span className="tfd l" aria-hidden="true"><i className="mi">chevron_left</i></span>{phoneTabs.map(([name, href]) => <a href={href} className={name === tab ? 'on' : ''} key={name}>{name}</a>)}<span className="tfd" aria-hidden="true"><i className="mi">chevron_right</i></span></nav>
                {children}
            </main>
            <nav className="tbp">{phoneSections.map(([icon, name, href]) => <a href={href} className={name === 'Ops' ? 'on' : ''} key={name}><span className="i">{icon}</span><span>{name}</span></a>)}</nav>
        </div>
    );
}
