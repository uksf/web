import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from 'react';
import { navigation, home } from '../home-fixture';
import { paintCanvas } from '../ui/paint';
import sand from './sand.json';
import '../ui/admin-frame.css';
import '../ui/admin-lists.css';
import '../ui/admin-tablet.css';
import '../ui/admin-phone.css';

export type Layout = 'desk' | 'tablet' | 'phone';

export const adminTabs = [
    ['Audit', '/admin/audit'], ['Errors', '/admin/errors'], ['Logs', '/admin/logs'], ['Discord', '/admin/discord'], ['Tools', '/admin/tools'],
    ['Variables', '/admin/variables'], ['Arma server', '/admin/servers'], ['Backups', '/admin/backups'], ['Channels', '/admin/channels'], ['Resources', '/admin/resources'],
] as const;

export type AdminTab = typeof adminTabs[number][0];

const navLinks: Record<string, string> = { Home: '/home', Admin: '/admin/audit' };

function Sand({ phone, width, height }: { phone: boolean; width: number; height: number }) {
    const ref = useRef<HTMLCanvasElement>(null);
    const board = phone ? sand.phone : sand.page;
    useLayoutEffect(() => { if (ref.current) paintCanvas(ref.current, board); }, [board]);
    return <canvas ref={ref} data-admin-sand={phone ? 'phone' : 'page'} width={board.w} height={board.h} aria-hidden="true" style={{ width, height }} />;
}

function Tabs({ tab, scrolls }: { tab: AdminTab; scrolls: boolean }) {
    const fade = (left: boolean) => <span className={left ? 'tfd l' : 'tfd'} aria-hidden="true"><i className="mi">{left ? 'chevron_left' : 'chevron_right'}</i></span>;
    return <nav className="p1tabs" aria-label="Admin">{scrolls ? fade(true) : null}{adminTabs.map(([name, href]) => <a href={href} className={name === tab ? 'on' : ''} aria-current={name === tab ? 'page' : undefined} key={name}>{name}</a>)}{scrolls ? fade(false) : null}</nav>;
}

const logo = { display: 'inline-block', backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', flex: 'none' } as const;

export function AdminFrame({ layout, tab, width, height, body = 'ab', overlay, children }: { layout: Layout; tab: AdminTab; width: number; height: number; body?: string; overlay?: ReactNode; children: ReactNode }) {
    const size = { '--board-w': `${width}px`, '--board-h': `${height}px` } as CSSProperties;
    const page = <main className="pg"><div className="ph"><div><h1>Admin</h1></div></div><Tabs tab={tab} scrolls={layout !== 'desk'} /><div className={body}>{children}</div>{overlay}</main>;
    if (layout === 'phone') return <div className="vp admin phone" style={size}><div className="fx"><Sand phone width={width} height={height} /></div><div className="gr" /><div className="vp-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ ...logo, width: 30, height: 30 }} /><span className="t">UKSF</span><span className="f" /><a href="/home/notifications" className="ic" aria-label="Notifications">notifications_none</a><a href="/home/profile" className="av">{home.initials}</a></div>{page}<nav className="tbp"><a href="/home"><span className="i">home</span><span>Home</span></a><a href="/operations"><span className="i">public</span><span>Ops</span></a><a href="/personnel"><span className="i">people</span><span>Personnel</span></a><a href="/modpack"><span className="i">build</span><span>Modpack</span></a><a href="/more" className="on"><span className="i">menu</span><span>More</span></a></nav></div>;
    const end = layout === 'tablet' && (tab === 'Variables' || tab === 'Channels' || tab === 'Resources');
    return <div className={layout === 'tablet' ? `vh admin tablet${end ? ' tabs-end' : ''}` : 'vh admin'} style={size}><div className="fx"><Sand phone={false} width={width} height={height} /></div><div className="gr" /><div className="vh-h"><span className="img-logo" role="img" aria-label="UKSF crest" style={{ ...logo, width: 36, height: 36 }} /><span className="t">{home.organisation}</span><span className="f" /><a href="/home/notifications" className="ic" aria-label="Notifications">notifications_none</a><a href="/home/profile" className="av">{home.initials}</a></div><div className="vh-b"><nav className="vh-n">{navigation.map(([icon, name]) => <a href={navLinks[name] ?? `/${name.toLowerCase()}`} className={name === 'Admin' ? 'on' : ''} key={name}><span className="i">{icon}</span>{name}</a>)}</nav>{page}</div></div>;
}
