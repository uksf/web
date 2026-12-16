import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { PageHeader } from '../../../ui/page-header';
import './command-org.css';
import '../../../ui/phone-tabs.css';

const tabs = ['Requests', 'Members', 'Units', 'Ranks', 'Roles', 'Training'];

export function CommandFrame({ children }: { children: ReactNode }) {
    return <div className="command-org app-command" data-testid="command">
        <PageHeader title="Command" tabs={<nav className="p1tabs ptabs" aria-label="Command pages">
            <span className="tfd l" aria-hidden="true"><i className="mi">chevron_left</i></span>
            {tabs.map(tab => <NavLink key={tab} to={`/command/${tab.toLowerCase()}`} className={({ isActive }) => isActive ? 'on' : ''}>{tab}</NavLink>)}
            <span className="tfd" aria-hidden="true"><i className="mi">chevron_right</i></span>
        </nav>} />
        {children}
    </div>;
}
