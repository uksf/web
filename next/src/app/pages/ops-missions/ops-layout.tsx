import type { CSSProperties, ReactNode } from 'react';
import { OperationsHeader } from '../operations-header';
import { usePhone } from '../../shell/use-phone';
import '../../../ui/ops-shell.css';
import '../../../ui/ops-missions-campaign.css';
import '../../../ui/ops-missions-list.css';
import '../../../ui/ops-missions-phone.css';
import '../../../ui/ops-missions-scroll.css';
import './ops-missions.css';
import './phone-layout.css';

export type OpsTab = 'Campaigns' | 'AAR' | 'Missions';

const fluid = { '--ops-w': '100%', '--ops-h': 'auto', '--ops-b': 'auto' } as CSSProperties;

type OpsLayoutProps = {
    tab: OpsTab; family?: 'opc' | 'opm'; variant: string; phoneVariant?: string; children?: ReactNode; status?: ReactNode; after?: ReactNode;
};

export function OpsLayout({ tab, family = 'opc', variant, phoneVariant, children, status, after }: OpsLayoutProps) {
    const phone = usePhone();
    const root = phone && phoneVariant ? `vp opp ${phoneVariant} ops-app` : `vh ${family} ${variant} ops-app`;
    return <>
        <div id="ops-root" className={root} style={fluid} data-testid="ops">
            <div className="pg">
                <OperationsHeader active={tab} />
                {children}
            </div>
        </div>
        {status ? <div className="ops-state">{status}</div> : null}
        {after}
    </>;
}
