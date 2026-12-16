import type { Permission } from './permissions';

export interface RouteRule { path: string; only?: Permission; except?: Permission[]; fallback?: string }
const signedIn: Permission[] = ['UNLOGGED'];
export const routeRules: RouteRule[] = [
    { path: '/login', only: 'UNLOGGED' },
    { path: '/profile', except: signedIn },
    { path: '/admin', only: 'ADMIN', except: signedIn },
    { path: '/recruitment', only: 'RECRUITER', except: signedIn },
    { path: '/information/docs', only: 'MEMBER', except: signedIn },
    { path: '/information/boards', only: 'MEMBER', except: signedIn },
    { path: '/units', except: signedIn },
    { path: '/command', only: 'COMMAND', except: signedIn },
    { path: '/operations', except: signedIn },
    { path: '/operations/servers', only: 'SERVERS', except: signedIn, fallback: '/operations/aar' },
    { path: '/operations/missions', only: 'SERVERS', except: signedIn, fallback: '/operations/aar' },
    { path: '/operations/npcs', only: 'SUPERADMIN', except: signedIn, fallback: '/operations/aar' },
    { path: '/operations/campaigns', only: 'MEMBER', except: signedIn },
    { path: '/operations/aar', only: 'MEMBER', except: signedIn },
    { path: '/personnel', except: signedIn },
    { path: '/personnel/loas', only: 'MEMBER', except: signedIn },
    { path: '/personnel/activity', only: 'MEMBER', except: signedIn },
    { path: '/personnel/discharges', only: 'DISCHARGES', except: signedIn },
    { path: '/modpack', except: ['UNLOGGED', 'UNCONFIRMED'] },
    ...['releases', 'builds-dev', 'builds-rc', 'workshop'].map(path => ({ path: `/modpack/${path}`, only: 'MEMBER' as const, except: signedIn }))
];

export function routeRedirect(url: string, permissions: readonly Permission[], storage: Storage): string | null {
    const path = url.split(/[?#]/, 1)[0].toLowerCase().replace(/\/$/, '') || '/';
    for (const rule of routeRules) {
        if (path !== rule.path && !path.startsWith(`${rule.path}/`)) continue;
        const denied = rule.only && !permissions.includes(rule.only) || rule.except?.some(permission => permissions.includes(permission));
        if (!denied) continue;
        if (permissions.includes('UNLOGGED') && rule.except?.includes('UNLOGGED')) {
            if (!url.startsWith('/login')) storage.setItem('auth_redirect_url', url);
            return '/login';
        }
        return rule.fallback ?? '/home';
    }
    return null;
}

const localOrigin = 'https://app.invalid';

export function localPath(value: string): string | null {
    if (!value.startsWith('/') || !URL.canParse(value, localOrigin)) return null;
    const url = new URL(value, localOrigin);
    return url.origin === localOrigin ? url.pathname + url.search + url.hash : null;
}

export function takeRedirect(storage: Storage): string | null {
    const value = storage.getItem('auth_redirect_url');
    storage.removeItem('auth_redirect_url');
    return value ? localPath(value) : null;
}
