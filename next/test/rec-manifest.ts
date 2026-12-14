import type { Correspondence, GlyphClip } from './gate-utils';
import type { Board, Section } from './manifest';

const desk = { width: 1440, role: 'member', root: '.vh', ignoredRootClasses: ['rec', 'rec-dialog'] };
const phone = { width: 375, role: 'member', root: '.vp', ignoredRootClasses: ['recp'] };

const historyControls: Correspondence[] = [
    { original: '.rcbar .inp2 > span.ph', live: '.rcbar .inp2 > input.ph', kind: 'form-control' },
    { original: '.rcbar > span.gb', live: '.rcbar > button.gb' },
    { original: '.pgn > i.mi', live: '.pgn > button.mi' },
];

const reviewControls: Correspondence[] = [
    { original: '.rvh > span.rvd', live: '.rvh > button.rvd' },
    { original: '.rvh > span.gb', live: '.rvh > button.gb' },
    { original: '.rvh > span.gd', live: '.rvh > button.gd' },
    { original: '.rvc > .rvp > div.rvi', live: '.rvc > .rvp > form.rvi' },
    { original: '.rvi > div.ta', live: '.rvi > textarea.ta', kind: 'form-control' },
    { original: '.rvi > span.gb', live: '.rvi > button.gb' },
];

const phoneReviewControls: Correspondence[] = [
    { original: '.pq > span.rvd', live: '.pq > button.rvd' },
    { original: '.pact > span.gb', live: '.pact > button.gb' },
    { original: '.pact > span.gd', live: '.pact > button.gd' },
];

const searchClip = (top: number): GlyphClip[] => [top, top + 1, top + 7].map(y => ({ x: 311, y, input: '.rcbar .inp2 > input.ph' }));

const board = (id: string, height: number, route: string, base: typeof desk | typeof phone, correspondences: Correspondence[], picks: Board['picks'] = ['8B'], glyphClips?: GlyphClip[]): Board => ({
    id, file: `${id}.dc.html`, original: `${id}.dc.html`, route, height, fixture: id, correspondences, picks, ...base, ...(glyphClips ? { glyphClips } : {}),
});

export const recSection: Section = {
    id: 'recruitment',
    boards: [
        board('Rec-1-Recruitment', 1400, '/recruitment', desk, historyControls, ['8B'], searchClip(853)),
        board('Rec-6-Recruitment-SR1', 1400, '/recruitment/sr1', desk, historyControls, ['8B'], searchClip(853)),
        board('Rec-2-No-active', 1200, '/recruitment/empty', desk, historyControls, ['8B'], searchClip(441)),
        board('Rec-3-Application-submitted', 900, '/recruitment/tom', desk, reviewControls, ['8B', '7C']),
        board('Rec-4-Application-accepted', 900, '/recruitment/zach', desk, reviewControls, ['8B', '7C']),
        board('Rec-5-Application-rejected', 900, '/recruitment/leo', desk, reviewControls, ['8B', '7C']),
        board('Rec-7-Reject-confirm', 900, '/recruitment/tom/reject', desk, [
            ...reviewControls,
            { original: '.dlf > span.bt', live: '.dlf > button.bt' },
        ], ['8B', '7C']),
        board('Mobile-72-Phone-Recruitment', 1150, '/recruitment', phone, []),
        board('Mobile-73-Phone-Recruitment-SR1', 1150, '/recruitment/sr1', phone, []),
        board('Mobile-74-Phone-Application', 1340, '/recruitment/tom', phone, phoneReviewControls),
    ],
};
