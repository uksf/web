import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { usePhone } from '../../shell/use-phone';
import { useCan } from './data';
import '../../../ui/ops-shell.css';
import '../../../ui/ops-missions-campaign.css';
import '../../../ui/ops-missions-list.css';
import '../../../ui/ops-missions-phone.css';
import '../../../ui/ops-missions-scroll.css';
import './ops-missions.css';
import './phone-layout.css';

export type OpsTab = 'Campaigns' | 'AAR' | 'Missions';

const fluid = { '--ops-w': '100%', '--ops-h': 'auto', '--ops-b': 'auto' } as CSSProperties;

function useTabs(): [string, string][] {
    const can = useCan();
    const tabs: [string, string][] = [['Campaigns', '/operations/campaigns'], ['AAR', '/operations/aar']];
    if (!can.servers) return tabs;
    return [...tabs, ['Missions', '/operations/missions'], ...(can.superadmin ? [['NPCs', '/operations/npcs'] as [string, string]] : []), ['Servers', '/operations/servers']];
}

function Tabs({ active, phone }: { active: OpsTab; phone: boolean }) {
    const left = phone ? <span className="tfd l" aria-hidden="true"><i className="mi">chevron_left</i></span> : null;
    const right = phone ? <span className="tfd" aria-hidden="true"><i className="mi">chevron_right</i></span> : null;
    return <nav className="p1tabs" aria-label="Operations">
        {left}{useTabs().map(([name, to]) => <Link to={to} className={name === active ? 'on' : ''} aria-current={name === active ? 'page' : undefined} key={name}>{name}</Link>)}{right}
    </nav>;
}

type OpsLayoutProps = {
    tab: OpsTab; family?: 'opc' | 'opm'; variant: string; phoneVariant?: string; children?: ReactNode; status?: ReactNode; after?: ReactNode;
};

export function OpsLayout({ tab, family = 'opc', variant, phoneVariant, children, status, after }: OpsLayoutProps) {
    const phone = usePhone();
    const root = phone && phoneVariant ? `vp opp ${phoneVariant} ops-app` : `vh ${family} ${variant} ops-app`;
    return <>
        <div id="ops-root" className={root} style={fluid} data-testid="ops">
            <div className="pg">
                <div className="ph"><div><h1>Operations</h1></div></div>
                <Tabs active={tab} phone={phone} />
                {children}
            </div>
        </div>
        {status ? <div className="ops-state">{status}</div> : null}
        {after}
    </>;
}
