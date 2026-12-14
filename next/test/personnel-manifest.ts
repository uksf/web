import { personnelBoards, viewRoutes, type PersonnelView } from '../src/personnel-boards';
import type { Correspondence, GlyphClip } from './gate-utils';
import type { Board } from './manifest';

const textHost = (selector: string): Correspondence => ({ original: selector, live: selector, kind: 'formControlTextHost' });
const tag = (original: string, live: string): Correspondence => ({ original, live });
const control = (original: string, live: string): Correspondence => ({ original, live, kind: 'form-control' });

const pager = tag('.p1pg > span.ib.gb', '.p1pg > button.ib.gb');
const loaToolbar = [
    tag('.p1bar > span.gb', '.p1bar > button.gb'),
    tag('.p1bar > a.gb', '.p1bar > button.gb'),
    textHost('.p1bar > span.qdp'),
    pager,
    tag('.qcd > span.p4del', '.qcd > button.p4del'),
];
const dialog = [
    tag('.vh-b > div.dlg3', '.vh-b > form.dlg3'),
    tag('.vp > div.nlx', '.vp > form.nlx'),
    control('.ta > span.val', '.ta > textarea.val'),
    control('.ta > span.ph', '.ta > textarea.ph'),
    control('.inp2 > span.val', '.inp2 > input.val'),
    control('.inp2 > span.ph', '.inp2 > input.ph'),
    tag('.dft2 > a.gd', '.dft2 > button.gd'),
    tag('.nlx > a.gd', '.nlx > button.gd'),
];

const correspondences: Record<PersonnelView, Correspondence[]> = {
    roster: [],
    loas: [...loaToolbar, textHost('.p1bar > span.p1f')],
    'loa-open': [...loaToolbar, textHost('.p1bar > span.p1f')],
    'no-matches': [...loaToolbar, control('.p1f > span.qtyped', '.p1f > input.qtyped'), tag('.est > a.b2c', '.est > button.b2c')],
    'next-op': [...loaToolbar, textHost('.p1bar > span.p1f')],
    'next-training': [...loaToolbar, textHost('.p1bar > span.p1f')],
    date: [...loaToolbar, textHost('.p1bar > span.p1f')],
    new: [...loaToolbar, textHost('.p1bar > span.p1f'), ...dialog],
    'new-late': [...loaToolbar, textHost('.p1bar > span.p1f'), ...dialog],
    'new-invalid': [...loaToolbar, textHost('.p1bar > span.p1f'), ...dialog],
    discharges: [tag('.p1bar > span.ib.gb', '.p1bar > button.ib.gb'), textHost('.p1bar > span.p1f'), pager],
    'discharge-open': [tag('.p1bar > span.ib.gb', '.p1bar > button.ib.gb'), textHost('.p1bar > span.p1f'), pager],
};

const clip = (input: string, points: [number, number][]): GlyphClip[] => points.map(([x, y]) => ({ x, y, input }));
const phoneFilter = clip('.p1f input', [[87, 239], [87, 240]]);

const glyphClips: Record<string, GlyphClip[]> = {
    'Pers-10-LOAs-next-op': clip('.p1f input', [[945, 225], [945, 226]]),
    'Pers-12-LOAs-date': clip('.qdp input', [[1329, 225], [1329, 226]]),
    'Pers-13-New-LOA-filled': clip('#loa-reason', [[539, 313]]),
    'Pers-14-New-LOA-late': [...clip('#loa-start', [[609, 419], [609, 420], [609, 421]]), ...clip('#loa-end', [[851, 419], [851, 420], [851, 421]])],
    'Pers-15-New-LOA-invalid': [...clip('#loa-reason', [[539, 313]]), ...clip('#loa-end', [[851, 419], [851, 420], [851, 421]])],
    'Mobile-20-Phone-LOAs': phoneFilter,
    'Mobile-33-Phone-LOA-open': phoneFilter,
    'Mobile-34-Phone-LOAs-next-op': phoneFilter,
    'Mobile-35-Phone-LOAs-next-training': phoneFilter,
    'Mobile-36-Phone-LOAs-date': [...clip('.qdp input', [[203, 193]]), ...clip('.p1f input', [[87, 243], [87, 244]])],
    'Mobile-37-Phone-New-LOA': [...clip('#loa-reason', [[29, 161], [29, 172]]), ...clip('#loa-end', [[205, 265], [205, 266], [205, 267], [205, 268]])],
    'Mobile-38-Phone-New-LOA-late': [...clip('#loa-start', [[99, 267], [99, 268], [99, 269]]), ...clip('#loa-end', [[205, 271]])],
    'Mobile-123-Tablet-LOAs': clip('.p1f input', [[199, 271], [199, 272]]),
};

export const personnelSection: { id: string; boards: Board[] } = {
    id: 'personnel',
    boards: personnelBoards.map(board => ({
        id: board.id, file: `${board.id}.dc.html`, original: `${board.id}.dc.html`,
        route: viewRoutes[board.view], width: board.width, height: board.height,
        role: 'member', fixture: board.id, correspondences: correspondences[board.view], picks: ['8B'],
        root: '.vh, .vp', ignoredRootClasses: ['pers', 'loas', 'roster', 'discharges'], glyphClips: glyphClips[board.id],
    })),
};
