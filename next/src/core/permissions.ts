import { claims } from './session';

export const permissionNames = ['CONFIRMED', 'MEMBER', 'UNCONFIRMED', 'SUPERADMIN', 'ADMIN', 'COMMAND', 'NCO', 'PERSONNEL', 'RECRUITER', 'RECRUITER_LEAD', 'SERVERS', 'TESTER', 'ACTIVITY', 'DISCHARGES', 'SR5', 'UNLOGGED'] as const;
export type Permission = typeof permissionNames[number];

const lookup: Partial<Record<Permission, Permission[]>> = {
    SUPERADMIN: ['SUPERADMIN'], ADMIN: ['ADMIN'], COMMAND: ['COMMAND', 'SERVERS', 'ACTIVITY'],
    NCO: ['NCO', 'SERVERS', 'ACTIVITY', 'DISCHARGES'], PERSONNEL: ['PERSONNEL', 'DISCHARGES'],
    RECRUITER: ['RECRUITER', 'ACTIVITY', 'DISCHARGES'], RECRUITER_LEAD: ['RECRUITER_LEAD'],
    SERVERS: ['SERVERS', 'SR5'], TESTER: ['TESTER']
};

export function permissionsFor(membershipState: number, token: string | null): Permission[] {
    if (membershipState === 1) return ['CONFIRMED'];
    if (membershipState !== 2) return ['UNCONFIRMED'];
    const value = claims(token)['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'];
    const roles = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
    const permissions = new Set<Permission>(['MEMBER']);
    for (const [role, grants] of Object.entries(lookup)) {
        if (roles.includes(role)) for (const grant of grants) permissions.add(grant);
    }
    return [...permissions];
}
