import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import sand from './modpack-phone-sand.json';
import { paintCanvas } from './ui/paint';
import './ui/modpack-phone.css';

const tabs = [['Guide', '/modpack/guide'], ['Releases', '/modpack/releases'], ['Dev builds', '/modpack/dev-builds'], ['RC builds', '/modpack/rc-builds'], ['Workshop', '/modpack/workshop']];
const navigation = [['home', 'Home', '/home'], ['public', 'Ops', '/operations'], ['people', 'Personnel', '/personnel'], ['build', 'Modpack', '/modpack/guide'], ['menu', 'More', '/information']];

export function ModpackPhoneLayout({ height, page, children, detail = false }: { height: number; page: string; children: ReactNode; detail?: boolean }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => { if (canvas.current) paintCanvas(canvas.current, sand); }, []);
    return <div className="vp modpack-phone" data-px-host="" style={{ '--frame-h': `${height}px` } as CSSProperties}><div className="fx"><canvas ref={canvas} data-px="page" data-sand="modpack-phone" width={375} height={height} style={{ width: 375, height }} aria-hidden="true" /></div><div className="gr" /><div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ display: 'inline-block', width: 30, height: 30, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' }} /><span className="t">UKSF</span><span className="f" /><a href="/home/Home-2-Notifications" className="ic">notifications_none</a><a href="/home/Home-4-Profile-menu" className="av">JH</a></div><main className="pg">{!detail && <><div className="ph"><div><h1>Modpack</h1></div></div><nav className="p1tabs"><span className="tfd l"><i className="mi">chevron_left</i></span>{tabs.map(([label, href]) => <a href={href} className={label === page ? 'on' : ''} key={label}>{label}</a>)}<span className="tfd"><i className="mi">chevron_right</i></span></nav></>}<div className="pm">{children}</div></main><nav className="tbp">{navigation.map(([icon, label, href]) => <a href={href} className={label === 'Modpack' ? 'on' : ''} key={label}><span className="i">{icon}</span><span>{label}</span></a>)}</nav></div>;
}
