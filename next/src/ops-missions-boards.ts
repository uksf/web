import type { OpsFamily, OpsTab } from './ops-shell';

export type OpsBoard = { id: string; width: number; height: number; family: OpsFamily; tab: OpsTab; body?: number; frame?: number };

const desk = (id: string, height: number, family: OpsFamily = 'opc', tab: OpsTab = 'Campaigns', width = 1440): OpsBoard => ({ id, width, height, family, tab });
const phone = (id: string, height: number, tab: OpsTab = 'Campaigns'): OpsBoard => ({ id, width: 375, height, family: 'opp', tab });

export const opsBoards: OpsBoard[] = [
    desk('Ops-01-Campaigns', 1300),
    desk('Ops-02-Campaign', 760),
    desk('Ops-34-Campaigns-empty', 700),
    desk('Ops-35-Campaign-not-found', 700),
    desk('Ops-36-Campaign-past', 1100),
    desk('Ops-05-Operation', 900),
    desk('Ops-08-Mission', 1990),
    desk('Ops-41-Operation-menu', 1120),
    desk('Ops-42-Mission-menu', 1120),
    desk('Ops-37-Mission-played', 1080),
    desk('Ops-38-WARNO-none', 900),
    desk('Ops-44-Mission-delete', 1990),
    { ...desk('Ops-26-Intel', 1000), frame: 1990 },
    { ...desk('Ops-48-Intel-delete', 1000), frame: 1990 },
    desk('Ops-04-New-campaign', 820),
    desk('Ops-21-Edit-campaign', 1360),
    desk('Ops-03-Campaign-delete', 1360),
    desk('Ops-22-New-operation', 820),
    desk('Ops-07-Edit-operation', 1160),
    desk('Ops-43-Operation-delete', 1160),
    desk('Ops-23-New-mission', 860),
    desk('Ops-24-Edit-mission', 1450),
    desk('Ops-25-WARNO-edit', 860),
    { ...desk('Ops-10-New-intel', 1300), frame: 1450 },
    { ...desk('Ops-49-Edit-intel', 1300), frame: 1450 },
    desk('Ops-12-Missions', 960, 'opm', 'Missions'),
    desk('Ops-27-Missions-uploading', 960, 'opm', 'Missions'),
    desk('Ops-28-Missions-drop', 900, 'opm', 'Missions'),
    desk('Ops-29-Missions-no-match', 900, 'opm', 'Missions'),
    desk('Ops-13-Missions-grouped', 900, 'opm', 'Missions'),
    desk('Ops-11-AAR', 900, 'opm', 'AAR'),
    { ...desk('Ops-45-Missions-archived', 1080, 'opm', 'Missions'), body: 836 },
    desk('Ops-46-Missions-delete', 960, 'opm', 'Missions'),
    desk('Ops-47-Missions-scrolled', 900, 'opm', 'Missions'),
    desk('W-Ops-12-Missions-fix', 960, 'opm', 'Missions', 1024),
    desk('Mobile-120-Tablet-Campaigns', 1400, 'opc', 'Campaigns', 768),
    desk('Mobile-121-Tablet-Operation', 1024, 'opc', 'Campaigns', 768),
    phone('Mobile-17-Phone-Campaigns', 1515),
    phone('Mobile-18-Phone-Operation', 1110),
    phone('Mobile-86-Phone-Mission', 1500),
    phone('Mobile-130-Phone-Intel', 1420),
    phone('Mobile-88-Phone-Missions', 1420, 'Missions'),
    phone('Mobile-87-Phone-Mission-edit', 1670),
];

export function opsBoard(id: string) {
    return opsBoards.find(board => board.id === id) ?? opsBoards[0];
}
