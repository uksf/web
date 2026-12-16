import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { useMedia } from '../../shell/use-phone';
import '../../../ui/ops-servers-reset.css';
import '../../../ui/ops-servers-base.css';
import '../../../ui/ops-servers-page.css';
import '../../../ui/ops-servers-detail.css';
import '../../../ui/ops-servers-small.css';
import '../../../ui/ops-servers-controls.css';
import './ops-page.css';

export type OpsLayout = 'phone' | 'tablet' | 'wide' | 'desk';

export function useOpsLayout(): OpsLayout {
    const phone = useMedia('(max-width: 639px)');
    const tablet = useMedia('(max-width: 1023px)');
    const wide = useMedia('(max-width: 1279px)');
    return phone ? 'phone' : tablet ? 'tablet' : wide ? 'wide' : 'desk';
}

function tabs(permissions: readonly string[]): [string, string][] {
    const base: [string, string][] = [['Campaigns', '/operations/campaigns'], ['AAR', '/operations/aar']];
    if (!permissions.includes('SERVERS')) return base;
    return [...base, ['Missions', '/operations/missions'], ...(permissions.includes('SUPERADMIN') ? [['NPCs', '/operations/npcs'] as [string, string]] : []), ['Servers', '/operations/servers']];
}

export function OpsFrame({ page, layout, strip, children }: { page: 'servers' | 'npcs'; layout: OpsLayout; strip?: ReactNode; children: ReactNode }) {
    const { permissions } = useAuthState();
    const phone = layout === 'phone';
    const classes = ['ops-servers', 'ops-page', `ops-${layout}`, `ops-page-${page}`, page === 'npcs' ? 'ops-icon-centre' : ''].filter(Boolean).join(' ');
    return <div className={classes} data-testid={`ops-${page}`}>
        <div className="ph"><div><h1>Operations</h1></div></div>
        <nav className="p1tabs" aria-label="Operations">
            {phone ? <span className="tfd l" aria-hidden="true"><i className="mi">chevron_left</i></span> : null}
            {tabs(permissions).map(([name, to]) => <NavLink className={({ isActive }) => isActive ? 'on' : ''} to={to} key={name}>{name}</NavLink>)}
            {phone ? <span className="tfd" aria-hidden="true"><i className="mi">chevron_right</i></span> : null}
        </nav>
        {strip}
        {children}
    </div>;
}
