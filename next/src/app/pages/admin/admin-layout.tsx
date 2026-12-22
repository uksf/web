import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { PageHeader } from '../../../ui/page-header';
import { useMedia, usePhone } from '../../shell/use-phone';
import '../../../ui/admin-frame.css';
import '../../../ui/admin-lists.css';
import '../../../ui/admin-tablet.css';
import '../../../ui/admin-phone.css';
import '../../../ui/select.css';
import './admin.css';

export type Layout = 'desk' | 'tablet' | 'phone';

export const adminTabs = [
    ['Audit', '/admin/audit'], ['Errors', '/admin/errors'], ['Logs', '/admin/logs'], ['Discord', '/admin/discord'], ['Tools', '/admin/tools'],
    ['Variables', '/admin/variables'], ['Arma server', '/admin/servers'], ['Backups', '/admin/backups'], ['Channels', '/admin/channels'], ['Resources', '/admin/resources'], ['Lifecycle', '/admin/lifecycle']
] as const;

export type AdminTab = typeof adminTabs[number][0];

export function useLayout(): Layout {
    const phone = usePhone();
    const tablet = useMedia('(max-width: 1023px)');
    return phone ? 'phone' : tablet ? 'tablet' : 'desk';
}

function Tabs({ tab, scrolls }: { tab: AdminTab; scrolls: boolean }) {
    const nav = useRef<HTMLElement>(null);
    useLayoutEffect(() => {
        if (scrolls) nav.current?.querySelector('a.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, [tab, scrolls]);
    const fade = (left: boolean) => <span className={left ? 'tfd l' : 'tfd'} aria-hidden="true"><i className="mi">{left ? 'chevron_left' : 'chevron_right'}</i></span>;
    return <nav ref={nav} className="p1tabs" aria-label="Admin">{scrolls ? fade(true) : null}{adminTabs.map(([name, href]) => <NavLink to={href} className={({ isActive }) => isActive ? 'on' : ''} key={name}>{name}</NavLink>)}{scrolls ? fade(false) : null}</nav>;
}

export function AdminPage({ tab, body = 'abd', overlay, children }: { tab: AdminTab; body?: string; overlay?: ReactNode; children: ReactNode }) {
    const layout = useLayout();
    const classes = ['admin', 'admin-app', layout === 'desk' ? '' : layout].filter(Boolean).join(' ');
    return <div className={classes} data-testid="admin"><div className="pg"><PageHeader title="Admin" tabs={<Tabs tab={tab} scrolls={layout !== 'desk'} />} /><div className={body}>{children}</div>{overlay}</div></div>;
}
