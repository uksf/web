import { opsBoards } from '../src/ops-missions-boards';
import { variants } from '../src/ops-missions-variants';
import type { Correspondence, GlyphClip } from './gate-utils';
import type { Section } from './manifest';

const launch: Correspondence = { original: '.ft > a.b1', live: '.ft > button.b1' };
const launchNow: Correspondence = { original: '.ch > a.b1', live: '.ch > button.b1' };
const openPicker: Correspondence = { original: '.nav > a.pk.open', live: '.nav > button.pk.open' };
const phonePickers: Correspondence = { original: '.qpk > a:not([href])', live: '.qpk > button' };
const readBrief: Correspondence = { original: '.qg > a.qm', live: '.qg > button.qm' };
const formPairs: Correspondence[] = [
    { original: '.cq > div.pn.trd', live: '.cq > form.pn.trd' },
    { original: '.ehead > a.b1', live: '.ehead > button.b1' },
    { original: '.cf > div.inp2:not(:has(> i)) > span', live: '.cf > div.inp2 > input', kind: 'form-control' },
    { original: '.cf > div.inp2:has(> i)', live: '.cf > button.inp2' },
    { original: '.tb > i.mi', live: '.tb > button.mi' },
    { original: '.tb > span.sty', live: '.tb > button.sty' },
    { original: '.tb .end > i.mi', live: '.tb .end > button.mi' },
];
const dialogButtons: Correspondence[] = [{ original: '.cft > a.b2', live: '.cft > button.b2' }, { original: '.cft > a.b1', live: '.cft > button.b1' }];
const filterHost: Correspondence = { original: '.mtb > div.inp3', live: '.mtb > div.inp3', kind: 'formControlTextHost' };
const filterValue: Correspondence = { original: '.inp3 > span.val', live: '.inp3 > input.val', kind: 'form-control' };
const upload: Correspondence = { original: '.mtb > a.b1', live: '.mtb > button.b1' };
const rowActions: Correspondence = { original: '.acts3 > a.ib3', live: '.acts3 > button.ib3' };
const files = [filterHost, upload, rowActions];
const correspondences: Record<string, Correspondence[]> = {
    'Ops-12-Missions': files,
    'Ops-45-Missions-archived': [...files, { original: '.hpg > a', live: '.hpg > button' }],
    'Ops-46-Missions-delete': [...files, ...dialogButtons],
    'W-Ops-12-Missions-fix': files,
    'Ops-47-Missions-scrolled': files,
    'Ops-13-Missions-grouped': [...files, { original: '.mtb > a.b2', live: '.mtb > button.b2' }, { original: '.fold3 > div.fh3', live: '.fold3 > button.fh3' }, { original: '.gp3 > div.fh3', live: '.gp3 > button.fh3' }],
    'Ops-27-Missions-uploading': files,
    'Ops-28-Missions-drop': [filterHost, upload],
    'Ops-29-Missions-no-match': [filterValue, upload],
    'Ops-05-Operation': [launch],
    'Mobile-121-Tablet-Operation': [launch],
    'Ops-08-Mission': [launchNow],
    'Ops-26-Intel': [],
    'Ops-04-New-campaign': formPairs,
    'Ops-21-Edit-campaign': formPairs,
    'Ops-03-Campaign-delete': [...formPairs, ...dialogButtons],
    'Ops-22-New-operation': formPairs,
    'Ops-07-Edit-operation': [...formPairs, launch],
    'Ops-43-Operation-delete': [...formPairs, launch, ...dialogButtons],
    'Ops-23-New-mission': formPairs,
    'Ops-24-Edit-mission': formPairs,
    'Ops-25-WARNO-edit': formPairs,
    'Ops-10-New-intel': formPairs,
    'Ops-49-Edit-intel': formPairs,
    'Mobile-17-Phone-Campaigns': [phonePickers, readBrief],
    'Mobile-18-Phone-Operation': [phonePickers, readBrief, launch],
    'Mobile-130-Phone-Intel': [phonePickers],
    'Mobile-88-Phone-Missions': [{ original: '.qm3 > div.inp3', live: '.qm3 > div.inp3', kind: 'formControlTextHost' }, { original: '.row3 > a.b1', live: '.row3 > button.b1' }, { original: '.mr3 > a.ib3', live: '.mr3 > button.ib3' }],
    'Mobile-87-Phone-Mission-edit': [phonePickers, { original: '.qo > div.qp', live: '.qo > form.qp' }, { original: '.qbar > a.b1', live: '.qbar > button.b1' }, ...formPairs.slice(2)],
    'Mobile-86-Phone-Mission': [phonePickers, { original: '.qa > a.b1', live: '.qa > button.b1' }],
    'Ops-11-AAR': [],
    'Ops-48-Intel-delete': [{ original: '.qft > span.qb', live: '.qft > button.qb' }],
    'Ops-41-Operation-menu': [launchNow, openPicker],
    'Ops-42-Mission-menu': [launchNow, openPicker],
    'Ops-38-WARNO-none': [launchNow],
    'Ops-44-Mission-delete': [launchNow, ...dialogButtons],
};

const glyphClips: Record<string, GlyphClip[]> = {
    'Ops-29-Missions-no-match': [{ x: 217, y: 232, input: '.inp3 > input' }],
};

export const opsMissionsSection: Section = {
    id: 'ops-missions',
    boards: opsBoards.map(board => ({
        id: board.id, file: `${board.id}.dc.html`, original: `${board.id}.dc.html`,
        route: `/operations/${board.id}`, width: board.width, height: board.height, role: 'member', fixture: board.id,
        correspondences: correspondences[board.id] ?? [], picks: ['8B', '8B-ops'], root: board.id === 'Ops-11-AAR' ? '.vh, .vp, .u-app' : '.vh, .vp', ignoredRootClasses: [board.family, variants[board.id]], glyphClips: glyphClips[board.id],
    })),
};
