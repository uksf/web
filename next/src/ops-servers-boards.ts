import type { OpsLayout, OpsTab } from './ops-servers-shell';

export type OpsBoard = { id: string; width: number; height: number; layout: OpsLayout; tab: OpsTab; classes: string[] };

export const opsRoute = (board: OpsBoard) => `/ops/${board.tab === 'NPCs' ? 'npcs' : 'servers'}/${board.id}`;

const widths: Record<OpsLayout, number> = { desk: 1440, wide: 1024, tablet: 768, phone: 375 };
const board = (layout: OpsLayout) => (id: string, tab: OpsTab, height = 900, classes: string[] = []): OpsBoard => ({ id, width: widths[layout], height, layout, tab, classes: [`ops-page-${tab === 'NPCs' ? 'npcs' : 'servers'}`, ...classes] });
const desk = board('desk');
const wide = board('wide');
const phone = board('phone');
const tablet = board('tablet');

export const opsServersBoards: OpsBoard[] = [
    desk('Ops-17-Servers', 'Servers'),
    desk('Ops-30-Servers-control-disabled', 'Servers'),
    desk('Ops-31-Servers-running', 'Servers'),
    desk('Ops-32-Servers-empty', 'Servers'),
    desk('Ops-33-Servers-drop', 'Servers'),
    desk('Ops-52-Server-offline', 'Servers'),
    desk('Ops-54-Launch-failed', 'Servers'),
    desk('Ops-55-Launched-warnings', 'Servers'),
    desk('Ops-60-Servers-load-failed', 'Servers'),
    desk('Ops-61-Servers-live-stopped', 'Servers'),
    desk('Ops-57-Stop-server', 'Servers'),
    desk('Ops-58-Server-delete', 'Servers'),
    desk('Ops-59-Kill-all', 'Servers', 900, ['ops-confirm']),
    desk('Ops-18-Add-server', 'Servers'),
    desk('Ops-19-Edit-server', 'Servers'),
    desk('Ops-53-Mission-picker', 'Servers'),
    desk('Ops-56-Server-log', 'Servers'),
    desk('Ops-14-NPCs', 'NPCs', 900, ['ops-icon-centre']),
    desk('Ops-15-NPC-moods', 'NPCs', 900, ['ops-icon-centre']),
    desk('Ops-39-NPC-generating', 'NPCs', 900, ['ops-icon-centre']),
    desk('Ops-40-NPCs-empty', 'NPCs', 1000),
    desk('Ops-50-NPCs-no-match', 'NPCs'),
    desk('Ops-51-NPC-error', 'NPCs', 960, ['ops-icon-centre']),
    desk('Ops-16-Upload-voice', 'NPCs', 1000),
    desk('Ops-48-Upload-voice-invalid', 'NPCs', 1000),
    desk('Ops-49-NPC-delete', 'NPCs', 900, ['ops-icon-centre']),
    wide('W-Ops-14-NPCs-fix', 'NPCs'),
    phone('Mobile-92-Phone-Servers', 'Servers'),
    tablet('Mobile-104-Tablet-Servers', 'Servers', 1000),
    tablet('Mobile-105-Tablet-Edit-server', 'Servers', 2020),
    tablet('Mobile-106-Tablet-NPCs', 'NPCs', 900, ['ops-icon-centre']),
    phone('Mobile-89-Phone-NPCs', 'NPCs'),
    phone('Mobile-90-Phone-NPC-voice', 'NPCs', 812),
    phone('Mobile-91-Phone-Upload-voice', 'NPCs', 1000),
    phone('Mobile-93-Phone-Server', 'Servers', 1100),
    phone('Mobile-94-Phone-Server-offline', 'Servers', 1080),
    phone('Mobile-95-Phone-Launch-failed', 'Servers', 1340),
    phone('Mobile-96-Phone-Server-log', 'Servers'),
    phone('Mobile-97-Phone-Edit-server', 'Servers', 2200),
    phone('Mobile-98-Phone-Add-server', 'Servers', 2200),
];

export function opsServersBoard(id: string | undefined) {
    return opsServersBoards.find(board => board.id === id) ?? opsServersBoards[0];
}

