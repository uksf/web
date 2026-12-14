import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from 'react';
import { navigation } from './home-fixture';
import { paintCanvas, type SandBoard } from './ui/paint';

const routes: Record<string, string> = { Home: '/home', Units: '/units', Recruitment: '/recruitment' };
const phoneTabs = [['home', 'Home', '/home'], ['public', 'Ops', '/operations'], ['people', 'Personnel', '/personnel'], ['build', 'Modpack', '/modpack'], ['menu', 'More', '/information']];
const logo = (size: number) => ({ display: 'inline-block', width: size, height: size, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }) as const;

export function SectionSand({ name, board, width, height }: { name: string; board: SandBoard; width: number; height: number }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, board); }, [board]);
    return <canvas ref={ref} data-section-sand={name} width={width} height={height} aria-hidden="true" style={{ width, height }} />;
}

type ChromeProps = { scope: string; active: string; sand: string; board: SandBoard; width: number; height: number; children: ReactNode; extra?: ReactNode };

export function DeskChrome({ scope, active, sand, board, width, height, children, extra }: ChromeProps) {
    return <div className={`vh ${scope}`} data-px-host style={{ '--page-w': `${width}px`, '--page-h': `${height}px` } as CSSProperties}>
        <div className="fx"><SectionSand name={sand} board={board} width={width} height={height} /></div>
        <div className="gr" />
        <div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={logo(36)} /><span className="t">United Kingdom Special Forces</span><span className="f" /><a href="/home/Home-2-Notifications" className="ic">notifications_none</a><a href="/home/Home-4-Profile-menu" className="av">JH</a></div>
        <div className="vh-b">
            <nav className="vh-n">{navigation.map(([icon, label]) => <a key={label} href={routes[label] ?? `/${label.toLowerCase()}`} className={label === active ? 'on' : undefined}><span className="i">{icon}</span>{label}</a>)}</nav>
            {children}
        </div>
        {extra}
    </div>;
}

export function PhoneChrome({ scope, sand, board, width, height, children }: Omit<ChromeProps, 'active' | 'extra'>) {
    return <div className={`vp ${scope}`} data-px-host style={{ height }}>
        <div className="fx"><SectionSand name={sand} board={board} width={width} height={height} /></div>
        <div className="gr" />
        <div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={logo(30)} /><span className="t">UKSF</span><span className="f" /><a href="/home/Home-2-Notifications" className="ic">notifications_none</a><a href="/home/Home-4-Profile-menu" className="av">JH</a></div>
        {children}
        <nav className="tbp">{phoneTabs.map(([icon, label, href]) => <a key={label} href={href} className={label === 'More' ? 'on' : undefined}><span className="i">{icon}</span><span>{label}</span></a>)}</nav>
    </div>;
}
