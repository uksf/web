import { adminBoards, type AdminBoard } from '../src/admin/boards';
import type { Correspondence, GlyphClip } from './gate-utils';
import type { PickId } from './picks';

const pager: Correspondence[] = [
    { original: '.pgr > span:first-child', live: '.pgr > button:first-child' },
    { original: '.pgr > i.mi', live: '.pgr > button.mi' },
    { original: '.pgr > span > i.mi', live: '.pgr > span > button.mi' },
    { original: '.ab > .inp2 > span.ph', live: '.ab > .inp2 > input.ph', kind: 'form-control' },
];

const filter: Correspondence[] = [
    { original: '.atb .inp2 > span.ph', live: '.atb .inp2 > input.ph', kind: 'form-control' },
    { original: '.atb .inp2 > span.val', live: '.atb .inp2 > input.val', kind: 'form-control' },
    { original: '.atb .inp2 > i.mi:last-child', live: '.atb .inp2 > button.mi' },
    { original: '.atb > span.chip', live: '.atb > button.chip' },
];

const variables: Correspondence[] = [
    { original: '.vfind .inp2 > span.ph', live: '.vfind .inp2 > input.ph', kind: 'form-control' },
    { original: '.cf .inp2 > span.ph', live: '.cf .inp2 > input.ph', kind: 'form-control' },
    { original: '.cf .inp2 > span.val', live: '.cf .inp2 > input.val', kind: 'form-control' },
    { original: '.ab > div.vf', live: '.ab > form.vf' },
    { original: '.vf > span.gb', live: '.vf > button.gb' },
    { original: '.gl > a', live: '.gl > button' },
    { original: '.rwas > a.rwa', live: '.rwas > button.rwa' },
    { original: '.pk8 > a.sel', live: '.pk8 > button.sel' },
];

const backups: Correspondence[] = [
    { original: '.bh > span.gd', live: '.bh > button.gd' },
    { original: '.bh > span.ib', live: '.bh > button.ib' },
    { original: '.tr2 > i.mi:first-child', live: '.tr2 > button.mi:first-child' },
    { original: '.tr2 > i.mi:last-child', live: '.tr2 > button.mi:last-child' },
    { original: '.erow > i.dlx', live: '.erow > button.dlx' },
    { original: '.erow > span.chk2', live: '.erow > button.chk2' },
    { original: '.rl > i.mi', live: '.rl > button.mi' },
    { original: '.en > span.tlk', live: '.en > button.tlk' },
    { original: '.addr .inp2 > span.ph', live: '.addr .inp2 > input.ph', kind: 'form-control' },
];

const channels: Correspondence[] = [
    { original: '.add10 > a', live: '.add10 > button' },
    { original: '.lt > a.cla', live: '.lt > button.cla' },
    { original: '.lt > a.cadd', live: '.lt > button.cadd' },
    { original: '.csec > div.ta', live: '.csec > textarea.ta', kind: 'form-control' },
    { original: '.cf .inp2 > span.ph', live: '.cf .inp2 > input.ph', kind: 'form-control' },
    { original: '.cf .inp2 > span.val', live: '.cf .inp2 > input.val', kind: 'form-control' },
    { original: '.btns > span.gb', live: '.btns > button.gb' },
    { original: '.btns > span.gd', live: '.btns > button.gd' },
    { original: '.pk8 > a.sel', live: '.pk8 > button.sel' },
    { original: '.pk8 > a.add', live: '.pk8 > button.add' },
];

const tools: Correspondence[] = [
    { original: '.tl > span.gb', live: '.tl > button.gb' },
    { original: '.imp > div.inp2', live: '.imp > button.inp2' },
    { original: '.imp > span.gb', live: '.imp > button.gb' },
    { original: '.qft > a.qb', live: '.qft > button.qb' },
];

const servers: Correspondence[] = [
    { original: '.upd9 > span.gd', live: '.upd9 > button.gd' },
    { original: '.st > span.gd', live: '.st > button.gd' },
];

const resources: Correspondence[] = [
    { original: '.chs > span', live: '.chs > button' },
    { original: '.prb > span', live: '.prb > button' },
    { original: '.rb > span.sel', live: '.rb > button.sel' },
    { original: '.prr > span.sel', live: '.prr > button.sel' },
    { original: '.prr > span.ib:nth-child(2)', live: '.prr > button.ib' },
    { original: '.prr > span.ib:last-child', live: '.prr > a.ib' },
    { original: '.st3 > a', live: '.st3 > button' },
    { original: '.trk > span.ev', live: '.trk > button.ev' },
    { original: '.ph3 > span.lk', live: '.ph3 > button.lk' },
];

const sectionExtras: Partial<Record<AdminBoard['tab'], Correspondence[]>> = { Backups: backups, Channels: channels, Tools: tools, 'Arma server': servers, Resources: resources };

const extras: Record<string, Correspondence[]> = {
    'Admin-7-Variables': variables,
    'Admin-8-Variables-key-taken': variables,
    'Mobile-110-Tablet-Variables': variables,
    'Admin-4-Audit-open': [{ original: '.lx > span.sb', live: '.lx > button.sb' }],
    'Admin-18-Errors-open': [{ original: '.lx > span.sb', live: '.lx > button.sb' }],
    'Admin-12-Logs-no-matches': [{ original: '.est > a.b2c', live: '.est > button.b2c' }],
};

const boardPicks: Record<string, PickId[]> = {
    'Admin-12-Logs-no-matches': ['8B', '149-9B'],
};

const filterClip = (x: number): GlyphClip[] => [225, 226].map(y => ({ x, y, input: '.atb .inp2 > input' }));

const nameClip = (x: number, y: number): GlyphClip[] => [y, y + 1].map(row => ({ x, y: row, input: '.cp .cf .inp2 > input' }));

const glyphClips: Record<string, GlyphClip[]> = {
    'Mobile-39-Phone-Admin': [193, 194].map(y => ({ x: 87, y, input: '.ab > .inp2 > input' })),
    'Admin-20-Channels': nameClip(513, 365),
    'Mobile-111-Tablet-Channels': nameClip(197, 423),
    'Admin-12-Logs-no-matches': filterClip(167),
    ...Object.fromEntries(['Admin-1-Audit', 'Admin-4-Audit-open', 'Admin-2-Errors', 'Admin-18-Errors-open', 'Admin-3-Logs', 'Mobile-100-Tablet-Audit', 'Mobile-101-Tablet-Errors', 'Mobile-102-Tablet-Logs', 'Admin-5-Discord', 'Mobile-103-Tablet-Discord'].map(id => [id, filterClip(199)])),
};

function correspondences(board: AdminBoard): Correspondence[] {
    return [...filter, ...pager, ...(sectionExtras[board.tab] ?? []), ...(extras[board.id] ?? [])];
}

export const adminSection = {
    id: 'admin',
    boards: adminBoards.map(board => ({
        id: board.id, file: `${board.id}.dc.html`, original: `${board.id}.dc.html`,
        route: board.route, width: board.width, height: board.height, role: 'admin', fixture: board.id,
        correspondences: correspondences(board), picks: boardPicks[board.id] ?? ['8B'],
        glyphClips: glyphClips[board.id],
        root: '.vh, .vp', ignoredRootClasses: ['admin', 'tablet', 'phone', 'tabs-end'],
    })),
};
