import type { Account } from '../../core/auth';
import type { Permission } from '../../core/permissions';

export type NavItem = { label: string; to: string; icon: string };

const home: NavItem = { label: 'Home', to: '/home', icon: 'home' };
const units: NavItem = { label: 'Units', to: '/units', icon: 'memory' };
const application: NavItem = { label: 'Application', to: '/application', icon: 'assignment' };
const about: NavItem = { label: 'About', to: '/information/about', icon: 'info' };
const memberStart: NavItem[] = [home, units, { label: 'Operations', to: '/operations', icon: 'public' }, { label: 'Personnel', to: '/personnel', icon: 'people' }];
const memberEnd: NavItem[] = [{ label: 'Modpack', to: '/modpack', icon: 'build' }, { label: 'Information', to: '/information', icon: 'layers' }];
const applicationWaiting = 2;

export function navItems(permissions: readonly Permission[], account: Account | null): NavItem[] {
    if (permissions.includes('UNLOGGED')) return [home, about, application];
    if (permissions.includes('CONFIRMED') || permissions.includes('UNCONFIRMED')) {
        const waiting = (account?.application as { state?: number } | undefined)?.state === applicationWaiting;
        return waiting ? [home, units, application, { label: 'Modpack', to: '/modpack/guide', icon: 'build' }] : [home, units, application];
    }
    if (!permissions.includes('MEMBER')) return [];
    return [
        ...memberStart,
        ...(permissions.includes('RECRUITER') ? [{ label: 'Recruitment', to: '/recruitment', icon: 'person_add' }] : []),
        ...(permissions.includes('COMMAND') ? [{ label: 'Command', to: '/command', icon: 'call_split' }] : []),
        ...(permissions.includes('ADMIN') ? [{ label: 'Admin', to: '/admin', icon: 'settings' }] : []),
        ...memberEnd
    ];
}

export function isSelected(item: NavItem, pathname: string): boolean {
    const section = pathname.split('/')[1];
    return item.to.slice(1) === section || pathname === item.to;
}

const tabOrder = ['Home', 'Operations', 'Personnel', 'Modpack'];
const shortLabels: Record<string, string> = { Operations: 'Ops' };

export function phoneTabs(items: NavItem[]): { tabs: NavItem[]; more: NavItem[] } {
    if (items.length <= 5) return { tabs: items, more: [] };
    const tabs = tabOrder.map(label => items.find(item => item.label === label)).filter((item): item is NavItem => !!item);
    return { tabs: tabs.map(item => ({ ...item, label: shortLabels[item.label] ?? item.label })), more: items.filter(item => !tabs.includes(item)) };
}
