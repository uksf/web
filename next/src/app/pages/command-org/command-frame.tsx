import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import './command-org.css';

const tabs = ['Requests', 'Members', 'Units', 'Ranks', 'Roles', 'Training'];

export function CommandFrame({ children }: { children: ReactNode }) {
    return <div className="command-org app-command" data-testid="command">
        <div className="ph"><div><h1>Command</h1></div></div>
        <nav className="p1tabs" aria-label="Command pages">
            {tabs.map(tab => <NavLink key={tab} to={`/command/${tab.toLowerCase()}`} className={({ isActive }) => isActive ? 'on' : ''}>{tab}</NavLink>)}
        </nav>
        {children}
    </div>;
}
