import { type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useBoardWidth } from '../auth-shell';
import { adminBoards, boardFor, layoutFor, type AdminBoard } from './boards';
import { AdminFrame, type AdminTab, type Layout } from './frame';
import { AuditPage, ErrorsPage, LogsPage } from './logs';
import { VariablesPage } from './variables';
import { BackupsPage, type BackupState } from './backups';
import { ChannelsPage } from './channels';
import { DiscordPage } from './discord';
import { ServersPage, ToolsPage } from './tools';
import { ResourcesPage, type ResourceState } from './resources';

const bodies: Partial<Record<AdminTab, string>> = { Backups: 'bk', Channels: 'ch', Resources: 'p1body' };

function content(board: AdminBoard, layout: Layout): ReactNode {
    const open = board.state === 'open' ? (board.tab === 'Audit' ? 4 : 2) : undefined;
    if (board.tab === 'Audit') return <AuditPage layout={layout} open={open} />;
    if (board.tab === 'Errors') return <ErrorsPage layout={layout} open={open} />;
    if (board.tab === 'Variables') return <VariablesPage layout={layout} keyTaken={board.state === 'key-taken'} />;
    if (board.tab === 'Discord') return <DiscordPage layout={layout} />;
    if (board.tab === 'Channels') return <ChannelsPage layout={layout} initial={board.state === 'add' ? 'add' : board.state === 'not-published' ? 2 : 0} />;
    if (board.tab === 'Backups') return <BackupsPage state={board.state as BackupState | undefined} />;
    if (board.tab === 'Arma server') return <ServersPage upToDate={board.state === 'up-to-date'} />;
    if (board.tab === 'Resources') return <ResourcesPage layout={layout} state={board.state as ResourceState | undefined} />;
    return <LogsPage layout={layout} noMatches={board.state === 'no-matches'} />;
}

export function AdminBoardPage({ id }: { id: string }) {
    const board = adminBoards.find(item => item.id === id)!;
    const layout = layoutFor(board.width);
    const body = board.tab === 'Resources' && layout === 'phone' ? 'pr' : bodies[board.tab];
    const frame = { layout, tab: board.tab, width: board.width, height: board.height, body };
    if (board.tab === 'Tools') return <ToolsPage frame={frame} running={board.state === 'running' ? 'Get Discord Roles' : undefined} confirming={board.state === 'confirm' ? 'Emergency Cleanup Stuck Builds' : undefined} />;
    return <AdminFrame {...frame}>{content(board, layout)}</AdminFrame>;
}

export function AdminRoute() {
    const { pathname } = useLocation();
    const width = useBoardWidth();
    const board = boardFor(pathname, width);
    if (!board) return null;
    return <AdminBoardPage id={board.id} />;
}
