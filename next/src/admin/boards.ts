import type { AdminTab, Layout } from './frame';

export type AdminBoard = { id: string; route: string; width: number; height: number; tab: AdminTab; state?: string };

const desk = (id: string, tab: AdminTab, route: string, height: number, state?: string): AdminBoard => ({ id, route, width: 1440, height, tab, state });
const tablet = (id: string, tab: AdminTab, route: string, height: number, state?: string): AdminBoard => ({ id, route, width: 768, height, tab, state });
const phone = (id: string, tab: AdminTab, route: string, height: number, state?: string): AdminBoard => ({ id, route, width: 375, height, tab, state });

export const adminBoards: AdminBoard[] = [
    desk('Admin-1-Audit', 'Audit', '/admin/audit', 1100),
    desk('Admin-4-Audit-open', 'Audit', '/admin/audit/open', 1100, 'open'),
    desk('Admin-2-Errors', 'Errors', '/admin/errors', 900),
    desk('Admin-18-Errors-open', 'Errors', '/admin/errors/open', 900, 'open'),
    desk('Admin-3-Logs', 'Logs', '/admin/logs', 1100),
    desk('Admin-12-Logs-no-matches', 'Logs', '/admin/logs/no-matches', 900, 'no-matches'),
    tablet('Mobile-100-Tablet-Audit', 'Audit', '/admin/audit', 1400),
    phone('Mobile-39-Phone-Admin', 'Audit', '/admin/audit', 1300, 'open'),
    tablet('Mobile-101-Tablet-Errors', 'Errors', '/admin/errors', 900),
    tablet('Mobile-102-Tablet-Logs', 'Logs', '/admin/logs', 1220),
    desk('Admin-7-Variables', 'Variables', '/admin/variables', 1100),
    desk('Admin-8-Variables-key-taken', 'Variables', '/admin/variables/key-taken', 1100, 'key-taken'),
    tablet('Mobile-110-Tablet-Variables', 'Variables', '/admin/variables', 900),
    desk('Admin-10-Backups', 'Backups', '/admin/backups', 1250),
    desk('Admin-11-Backups-browse', 'Backups', '/admin/backups/browse', 1250, 'browse'),
    desk('Admin-13-Backup-running', 'Backups', '/admin/backups/running', 1250, 'running'),
    desk('Admin-14-Backup-failed', 'Backups', '/admin/backups/failed', 1250, 'failed'),
    desk('Admin-15-Backups-no-runs', 'Backups', '/admin/backups/no-runs', 1250, 'no-runs'),
    desk('Admin-19-Backups-add-rule', 'Backups', '/admin/backups/add-rule', 1250, 'add-rule'),
    desk('Admin-5-Discord', 'Discord', '/admin/discord', 900),
    tablet('Mobile-103-Tablet-Discord', 'Discord', '/admin/discord', 900),
    desk('Admin-6-Tools', 'Tools', '/admin/tools', 900),
    desk('Admin-16-Tools-running', 'Tools', '/admin/tools/running', 900, 'running'),
    desk('Admin-30-Tools-confirm', 'Tools', '/admin/tools/confirm', 900, 'confirm'),
    desk('Admin-9-Servers', 'Arma server', '/admin/servers', 900),
    desk('Admin-17-Servers-up-to-date', 'Arma server', '/admin/servers/up-to-date', 900, 'up-to-date'),
    desk('Admin-20-Channels', 'Channels', '/admin/channels', 1000),
    desk('Admin-21-Channels-not-published', 'Channels', '/admin/channels/not-published', 1000, 'not-published'),
    desk('Admin-22-Channels-add', 'Channels', '/admin/channels/add', 1000, 'add'),
    tablet('Mobile-111-Tablet-Channels', 'Channels', '/admin/channels', 1040),
    desk('Admin-23-Resources', 'Resources', '/admin/resources', 2060),
    desk('Admin-24-Resources-hover', 'Resources', '/admin/resources/hover', 2060, 'hover'),
    desk('Admin-25-Resources-op', 'Resources', '/admin/resources/op', 2200, 'op'),
    desk('Admin-26-Resources-ops', 'Resources', '/admin/resources/ops', 900, 'ops'),
    desk('Admin-27-Resources-waiting', 'Resources', '/admin/resources/waiting', 600, 'waiting'),
    desk('Admin-28-Resources-no-samples', 'Resources', '/admin/resources/no-samples', 600, 'no-samples'),
    desk('Admin-29-Resources-unsupported', 'Resources', '/admin/resources/unsupported', 600, 'unsupported'),
    tablet('Mobile-99-Tablet-Resources', 'Resources', '/admin/resources', 2580),
    phone('Mobile-84-Phone-Resources', 'Resources', '/admin/resources', 2290),
    phone('Mobile-85-Phone-Resources-op', 'Resources', '/admin/resources/op', 1420, 'op'),
];

export const layoutFor = (width: number): Layout => width < 600 ? 'phone' : width < 1024 ? 'tablet' : 'desk';

export function boardFor(route: string, width: number) {
    const matches = adminBoards.filter(board => board.route === route);
    return matches.find(board => layoutFor(board.width) === layoutFor(width)) ?? matches[0];
}
