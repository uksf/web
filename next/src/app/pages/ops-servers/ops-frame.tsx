import type { ReactNode } from 'react';
import { OperationsHeader } from '../operations-header';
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

export function OpsFrame({ page, layout, strip, children }: { page: 'servers' | 'npcs'; layout: OpsLayout; strip?: ReactNode; children: ReactNode }) {
    const classes = ['ops-servers', 'ops-page', `ops-${layout}`, `ops-page-${page}`, page === 'npcs' ? 'ops-icon-centre' : ''].filter(Boolean).join(' ');
    return <div className={classes} data-testid={`ops-${page}`}>
        <OperationsHeader active={page === 'servers' ? 'Servers' : 'NPCs'} />
        {strip}
        {children}
    </div>;
}
