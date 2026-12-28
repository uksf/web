import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { NavLink } from 'react-router-dom';
import { useAuthState } from '../../../core/auth-context';
import { PageHeader } from '../../../ui/page-header';
import { useMedia, usePhone } from '../../shell/use-phone';
import '../../../ui/modpack-guide.css';
import '../../../ui/modpack-releases.css';
import '../../../ui/modpack-dialog.css';
import '../../../ui/modpack-build.css';
import '../../../ui/modpack-log.css';
import '../../../ui/modpack-rc.css';
import '../../../ui/modpack-workshop.css';
import '../../../ui/modpack-phone.css';
import './modpack.css';

const allTabs = [
    ['Guide', '/modpack/guide'],
    ['Releases', '/modpack/releases'],
    ['Dev builds', '/modpack/builds-dev'],
    ['RC builds', '/modpack/builds-rc'],
    ['Workshop', '/modpack/workshop']
] as const;

export function useAccess() {
    const { permissions } = useAuthState();
    return { member: permissions.includes('MEMBER'), admin: permissions.includes('ADMIN') };
}

export const useTablet = () => useMedia('(max-width: 1023px)');

function Tabs({ phone }: { phone: boolean }) {
    const { member } = useAccess();
    const tabs = member ? allTabs : allTabs.slice(0, 1);
    return (
        <nav className="p1tabs" aria-label="Modpack">
            {phone ? (
                <span className="tfd l" aria-hidden="true">
                    <i className="mi">chevron_left</i>
                </span>
            ) : null}
            {tabs.map(([label, to]) => (
                <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'on' : '')}>
                    {label}
                </NavLink>
            ))}
            {phone ? (
                <span className="tfd" aria-hidden="true">
                    <i className="mi">chevron_right</i>
                </span>
            ) : null}
        </nav>
    );
}

export function ModpackFrame({ actions, detail, children }: { actions?: ReactNode; detail?: ReactNode; children: ReactNode }) {
    const phone = usePhone();
    if (phone) {
        return (
            <div className="modpack-phone mpk phone" data-testid="modpack">
                {detail ?? <PageHeader title="Modpack" tabs={<Tabs phone />} />}
                <div className="pm">{children}</div>
            </div>
        );
    }
    return (
        <div className="modpack mpk" data-testid="modpack">
            <PageHeader title="Modpack" tabs={<Tabs phone={false} />} actions={actions} />
            {children}
        </div>
    );
}

export function Layer({ children, onDismiss }: { children: ReactNode; onDismiss?: () => void }) {
    useEffect(() => {
        document.body.classList.add('mpk-open');
        return () => document.body.classList.remove('mpk-open');
    }, []);
    return createPortal(
        <div className="modpack mpk-layer">
            <div className="mpk-scrim" aria-hidden="true" onPointerDown={onDismiss} />
            {children}
        </div>,
        document.body
    );
}

export function Back({ to, label, title, status }: { to: string; label: string; title: string; status?: ReactNode }) {
    return (
        <div className="pah">
            <NavLink to={to} className="bk icb lg" aria-label={label}>
                <i className="mi">arrow_back</i>
            </NavLink>
            <h1>{title}</h1>
            {status}
        </div>
    );
}
