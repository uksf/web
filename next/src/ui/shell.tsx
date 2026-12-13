import type { ReactNode } from 'react';

export type NavItem = { icon: string; label: string; href?: string };

export function Header({ organisation, initials, compact = false, children }: { organisation: string; initials?: string; compact?: boolean; children?: ReactNode }) {
    return (
        <header className={compact ? 'ui-header phone' : 'ui-header'}>
            <span className="img-logo" role="img" aria-label="UKSF crest" />
            <span className="t">{organisation}</span>
            <span className="f" />
            {children}
            {initials ? <a className="ui-avatar" href="#profile">{initials}</a> : null}
        </header>
    );
}

export function SideNav({ items, active }: { items: NavItem[]; active: string }) {
    return (
        <nav className="ui-rail" aria-label="Sections">
            {items.map(item => (
                <a className={item.label === active ? 'on' : ''} href={item.href ?? `#${item.label}`} key={item.label}>
                    <span className="i">{item.icon}</span>
                    {item.label}
                </a>
            ))}
        </nav>
    );
}

export function PhoneTabBar({ items, active }: { items: NavItem[]; active: string }) {
    return (
        <nav className="ui-tabbar" aria-label="Sections">
            {items.map(item => (
                <a className={item.label === active ? 'on' : ''} href={item.href ?? `#${item.label}`} key={item.label}>
                    <span className="i">{item.icon}</span>
                    <span>{item.label}</span>
                </a>
            ))}
        </nav>
    );
}
