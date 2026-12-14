import { opsRoute, opsServersBoards } from '../src/ops-servers-boards';
import type { Correspondence, GlyphClip } from './gate-utils';

const pair = (original: string, live: string): Correspondence => ({ original, live });

export const opsServersCorrespondences: Correspondence[] = [
    pair('.mtb > a.b2', '.mtb > button.b2'),
    pair('.hd > a.b2', '.hd > button.b2'),
    pair('.hd > a.ib3', '.hd > button.ib3'),
    pair('.lrow > div.pick', '.lrow > .pick'),
    { original: '.pick > span.val[style]', live: '.pick > input.val', kind: 'form-control' },
    pair('.lrow > a.b1', '.lrow > button.b1'),
    pair('.lt > a.b2', '.lt > button.b2'),
    pair('.r > span.bt', '.r > button.bt'),
    pair('.lu > span.bt', '.lu > button.bt'),
    pair('.bh > a.b2', '.bh > button.b2'),
    pair('.bh > a.ib3', '.bh > button.ib3'),
    pair('.src4 > a.pl', '.src4 > button.pl'),
    pair('.ml4 > div > a.pl', '.ml4 > div > button.pl'),
    pair('.acts3 > a.b2', '.acts3 > button.b2'),
    pair('.acts3 > a.b3', '.acts3 > button.b3'),
    { original: '.mtb > .inp3:not(:has(> .val))', live: '.mtb > .inp3', kind: 'formControlTextHost' },
    { original: '.inp3 > span.val', live: '.inp3 > input.val', kind: 'form-control' },
    { original: '.fld4 > .inp4', live: '.fld4 > .inp4', kind: 'formControlTextHost' },
    pair('.drop4 > a.b2', '.drop4 > button.b2'),
    pair('.ft4 > a.b2', '.ft4 > button.b2'),
    pair('.ft4 > a.b1', '.ft4 > button.b1'),
    pair('.cft > a.b2', '.cft > button.b2'),
    pair('.cft > a.b1', '.cft > button.b1'),
    pair('.dlf > span.bt', '.dlf > button.bt'),
    { original: '.sfx > div.sin:not(:has(> i))', live: '.sfx > input.sin', kind: 'form-control' },
    { original: '.sfx:nth-child(7) > .sin:has(> i)', live: '.sfx:nth-child(7) > .sin', kind: 'formControlTextHost' },
    { original: '.sfx:nth-child(8) > .sin:has(> i)', live: '.sfx:nth-child(8) > .sin', kind: 'formControlTextHost' },
    pair('.hd > a.b1', '.hd > button.b1'),
    { original: '.mbox > .mq', live: '.mbox > .mq', kind: 'formControlTextHost' },
    pair('.crumb > a.b2', '.crumb > button.b2'),
    pair('.lgt > a.ib3', '.lgt > .ib3'),
    pair('.lgt > a.fb', '.lgt > button.fb'),
    { original: '.lgt > .q', live: '.lgt > .q', kind: 'formControlTextHost' },
    pair('.ctl2 > a.b2', '.ctl2 > button.b2'),
    pair('.pk8 > a.sel', '.pk8 > button.sel'),
    { original: '.ph4 > .inp3', live: '.ph4 > .inp3', kind: 'formControlTextHost' },
    pair('.pm4 > div > a.pl', '.pm4 > div > button.pl'),
    pair('.pm4 > div > a.ib3', '.pm4 > div > button.ib3'),
    pair('.acts > a.b2', '.acts > .b2'),
    pair('.acts > a.b3', '.acts > button.b3'),
    pair('.plg .r > a.fb', '.plg .r > button.fb'),
    pair('.plg .r > a.ib3', '.plg .r > .ib3'),
    { original: '.plg .r > .q', live: '.plg .r > .q', kind: 'formControlTextHost' },
];

const modFilterClip: GlyphClip[] = [{ x: 1094, y: 397, input: '.mq input' }, { x: 1094, y: 398, input: '.mq input' }];
const glyphClips: Record<string, GlyphClip[]> = { 'Ops-18-Add-server': modFilterClip, 'Ops-19-Edit-server': modFilterClip, 'Ops-53-Mission-picker': [{ x: 476, y: 380, input: '.pick input.val' }], 'Ops-56-Server-log': [{ x: 349, y: 296, input: '.lgt .q input' }, { x: 349, y: 297, input: '.lgt .q input' }], 'Mobile-97-Phone-Edit-server': [489, 490, 491].map(y => ({ x: 203, y, input: 'input#ops-server-apiPort' })) };

export const opsServersRootClasses = ['ops-servers', 'ops-desk', 'ops-wide', 'ops-tablet', 'ops-phone', 'ops-page-servers', 'ops-page-npcs', 'ops-confirm', 'ops-icon-centre'];

export const opsServersSection = {
    id: 'ops-servers',
    boards: opsServersBoards.map(board => ({
        id: board.id, file: `${board.id}.dc.html`, original: `${board.id}.dc.html`,
        route: opsRoute(board), width: board.width, height: board.height, role: 'ops', fixture: board.id,
        correspondences: opsServersCorrespondences, picks: ['8B' as const], root: '.vh, .vp', ignoredRootClasses: opsServersRootClasses, glyphClips: glyphClips[board.id],
    })),
};
