import { commandOrgPhoneBoards } from './command-org-phone-manifest';
import { commandOrgUnitBoards } from './command-org-unit-manifest';
import type { Correspondence } from './gate-utils';
import type { Section } from './manifest';

const memberCorrespondences: Correspondence[] = [
    { original: '.inp2 > span.ph', live: '.inp2 > input.ph', formControl: true },
    { original: '.m6seg > span', live: '.m6seg > button' },
    { original: '.m6tb > span.gb', live: '.m6tb > button.gb' },
    { original: '.mFl > a.mBi', live: '.mFl > button.mBi' },
];

export const commandOrgSection: Section = {
    id: 'command-org',
    boards: [...commandOrgPhoneBoards, {
        id: 'Cmd-04-Members', original: 'Cmd-04-Members.dc.html', file: 'Cmd-04-Members.dc.html',
        route: '/command/members', width: 1440, height: 1200, role: 'command', fixture: 'Cmd-04-Members',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['165-8B list 300px'],
        correspondences: memberCorrespondences,
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[311, 225], [311, 226], [311, 232]] }],
    }, {
        id: 'Mobile-109-Tablet-Members', original: 'Mobile-109-Tablet-Members.dc.html', file: 'Mobile-109-Tablet-Members.dc.html',
        route: '/command/members', width: 768, height: 1140, role: 'command', fixture: 'Mobile-109-Tablet-Members',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: [],
        correspondences: memberCorrespondences.filter(pair => pair.original !== '.mFl > a.mBi'),
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[311, 225], [311, 226], [311, 232]] }],
    }, {
        id: 'Cmd-05-Member-expanded', original: 'Cmd-05-Member-expanded.dc.html', file: 'Cmd-05-Member-expanded.dc.html',
        route: '/command/members?member=LCpl.Fairbairn.G', width: 1440, height: 1200, role: 'command', fixture: 'Cmd-05-Member-expanded',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['165-8B list 300px'],
        correspondences: memberCorrespondences,
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[311, 225], [311, 226], [311, 232]] }],
    }, {
        id: 'Cmd-06-Members-view-mode', original: 'Cmd-06-Members-view-mode.dc.html', file: 'Cmd-06-Members-view-mode.dc.html',
        route: '/command/members?mode=coc', width: 1440, height: 1200, role: 'command', fixture: 'Cmd-06-Members-view-mode',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['165-8B list 300px'],
        correspondences: memberCorrespondences,
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[311, 225], [311, 226], [311, 232]] }],
    }, {
        id: 'Cmd-07-Members-grouped', original: 'Cmd-07-Members-grouped.dc.html', file: 'Cmd-07-Members-grouped.dc.html',
        route: '/command/members?grouped=1', width: 1440, height: 1200, role: 'command', fixture: 'Cmd-07-Members-grouped',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: [],
        correspondences: [
            ...memberCorrespondences.filter(pair => pair.original !== '.mFl > a.mBi' && pair.original !== '.m6tb > span.gb'),
            { original: '.m6tb > span.gb.sel2', live: '.m6tb > button.gb.sel2' },
            { original: '.mBl > a.mBi', live: '.mBl > button.mBi' },
            { original: '.mBl > div.m7u', live: '.mBl > button.m7u' },
            { original: '.m6tb > span.ib.gb', live: '.m6tb > button.ib.gb' },
        ],
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[311, 225], [311, 226], [311, 232]] }],
    }, {
        id: 'Cmd-27-Member-not-attached', original: 'Cmd-27-Member-not-attached.dc.html', file: 'Cmd-27-Member-not-attached.dc.html',
        route: '/command/members?grouped=1&unattached=1', width: 1440, height: 1200, role: 'command', fixture: 'Cmd-27-Member-not-attached',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: [],
        correspondences: [
            ...memberCorrespondences.filter(pair => pair.original !== '.mFl > a.mBi' && pair.original !== '.m6tb > span.gb'),
            { original: '.m6tb > span.gb.sel2', live: '.m6tb > button.gb.sel2' },
            { original: '.mBl > a.mBi', live: '.mBl > button.mBi' },
            { original: '.mBl > div.m7u', live: '.mBl > button.m7u' },
            { original: '.m6tb > span.ib.gb', live: '.m6tb > button.ib.gb' },
        ],
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[311, 225], [311, 226], [311, 232]] }],
    }, {
        id: 'Cmd-08-Edit-training', original: 'Cmd-08-Edit-training.dc.html', file: 'Cmd-08-Edit-training.dc.html',
        route: '/command/members?training=1', width: 1440, height: 1200, role: 'command', fixture: 'Cmd-08-Edit-training',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['165-8B list 300px'],
        correspondences: [
            ...memberCorrespondences,
            { original: '.dlg3', live: 'form.dlg3' },
            { original: '.dh > a.ib', live: '.dh > button.ib' },
            { original: '.chips > span.cp2', live: '.chips > button.cp2' },
            { original: '.chips > span.ph', live: '.chips > input.ph', formControl: true },
            { original: '.chips > span.ph', live: '#command-org-training-items', formControl: true },
            { original: '.seg3 > span', live: '.seg3 > button' },
            { original: '.dft2 > a.gb', live: '.dft2 > button.gb' },
            { original: '.dft2 > a.gd', live: '.dft2 > button.gd' },
        ],
        formControlGlyphClips: [
            { selector: '.inp2 > input.ph', pixels: [[311, 226], [311, 232]] },
            { selector: '#command-org-training-items', pixels: [[860, 364], [935, 356], [935, 357], [935, 364], [935, 365], [935, 366]] },
        ],
    },
    ...commandOrgUnitBoards, {
        id: 'Cmd-12-Ranks', original: 'Cmd-12-Ranks.dc.html', file: 'Cmd-12-Ranks.dc.html',
        route: '/command/ranks', width: 1440, height: 1583, role: 'command', fixture: 'Cmd-12-Ranks',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: [],
        correspondences: [{ original: '.ac > i.mi', live: '.ac > a.mi' }],
    }, {
        id: 'Cmd-13-Add-rank', original: 'Cmd-13-Add-rank.dc.html', file: 'Cmd-13-Add-rank.dc.html',
        route: '/command/ranks/add', width: 1440, height: 1622, role: 'command', fixture: 'Cmd-13-Add-rank',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['8B'],
        correspondences: [
            { original: '.ac > i.mi', live: '.ac > a.mi' },
            { original: '.kr.add', live: 'form.kr.add' },
            { original: '.kr.add > span.ki', live: '.kr.add > span.ki', formControlTextHost: true },
            { original: '.kr.add .sbg', live: '.kr.add button.sbg' },
        ],
    }, {
        id: 'Cmd-14-Roles', original: 'Cmd-14-Roles.dc.html', file: 'Cmd-14-Roles.dc.html',
        route: '/command/roles', width: 1440, height: 1660, role: 'command', fixture: 'Cmd-14-Roles',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: [],
        correspondences: [{ original: '.ac > i.mi', live: '.ac > a.mi' }],
    }, {
        id: 'Cmd-15-Training', original: 'Cmd-15-Training.dc.html', file: 'Cmd-15-Training.dc.html',
        route: '/command/training', width: 1440, height: 2324, role: 'command', fixture: 'Cmd-15-Training',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: [],
        correspondences: [{ original: '.ac > i.mi', live: '.ac > a.mi' }],
    }, {
        id: 'Cmd-16-Add-training', original: 'Cmd-16-Add-training.dc.html', file: 'Cmd-16-Add-training.dc.html',
        route: '/command/training/add', width: 1440, height: 2382, role: 'command', fixture: 'Cmd-16-Add-training',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['8B'],
        correspondences: [
            { original: '.ac > i.mi', live: '.ac > a.mi' },
            { original: '.kr.add', live: 'form.kr.add' },
            { original: '.kr.add > span.ki', live: '.kr.add > span.ki', formControlTextHost: true },
            { original: '.kib > span.ki', live: '.kib > span.ki', formControlTextHost: true },
            { original: '.kr.add .sbg', live: '.kr.add button.sbg' },
        ],
    }, {
        id: 'Cmd-17-Insert-rank', original: 'Cmd-17-Insert-rank.dc.html', file: 'Cmd-17-Insert-rank.dc.html',
        route: '/command/ranks/insert', width: 1440, height: 1642, role: 'command', fixture: 'Cmd-17-Insert-rank',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['8B'],
        correspondences: [
            { original: '.ac > i.mi', live: '.ac > a.mi' },
            { original: '.kr.add', live: 'form.kr.add' },
            { original: '.kr.add > span.ki', live: '.kr.add > span.ki', formControlTextHost: true },
            { original: '.kib > span.ki', live: '.kib > span.ki', formControlTextHost: true },
            { original: '.kr.add .sbg', live: '.kr.add button.sbg' },
        ],
    }, {
        id: 'Cmd-18-Edit-rank', original: 'Cmd-18-Edit-rank.dc.html', file: 'Cmd-18-Edit-rank.dc.html',
        route: '/command/ranks/edit', width: 1440, height: 1583, role: 'command', fixture: 'Cmd-18-Edit-rank',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['8B'],
        correspondences: [
            { original: '.ac > i.mi', live: '.ac > a.mi' },
            { original: '.kr.add', live: 'form.kr.add' },
            { original: '.kr.add > span.ki', live: '.kr.add > span.ki', formControlTextHost: true },
            { original: '.kr.add .sbg', live: '.kr.add button.sbg' },
        ],
    }, {
        id: 'Cmd-19-Delete-rank', original: 'Cmd-19-Delete-rank.dc.html', file: 'Cmd-19-Delete-rank.dc.html',
        route: '/command/ranks/delete', width: 1440, height: 900, role: 'command', fixture: 'Cmd-19-Delete-rank',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['8B'],
        correspondences: [
            { original: '.ac > i.mi', live: '.ac > a.mi' },
            { original: '.cft > span.gr2', live: '.cft > button.gr2' },
        ],
    }, {
        id: 'Cmd-20-Delete-unused-rank', original: 'Cmd-20-Delete-unused-rank.dc.html', file: 'Cmd-20-Delete-unused-rank.dc.html',
        route: '/command/ranks/delete-unused', width: 1440, height: 900, role: 'command', fixture: 'Cmd-20-Delete-unused-rank',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['8B'],
        correspondences: [
            { original: '.ac > i.mi', live: '.ac > a.mi' },
            { original: '.cft > span.gr2', live: '.cft > button.gr2' },
        ],
    }, {
        id: 'Cmd-21-Add-role', original: 'Cmd-21-Add-role.dc.html', file: 'Cmd-21-Add-role.dc.html',
        route: '/command/roles/add', width: 1440, height: 1660, role: 'command', fixture: 'Cmd-21-Add-role',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['8B'],
        correspondences: [
            { original: '.ac > i.mi', live: '.ac > a.mi' },
            { original: '.kr.add', live: 'form.kr.add' },
            { original: '.kr.add > span.ki', live: '.kr.add > span.ki', formControlTextHost: true },
            { original: '.kr.add .sbg', live: '.kr.add button.sbg' },
        ],
    }, {
        id: 'Cmd-22-Delete-training', original: 'Cmd-22-Delete-training.dc.html', file: 'Cmd-22-Delete-training.dc.html',
        route: '/command/training/delete', width: 1440, height: 900, role: 'command', fixture: 'Cmd-22-Delete-training',
        root: '.vh', ignoredRootClasses: ['command-org'], picks: ['8B'],
        correspondences: [
            { original: '.ac > i.mi', live: '.ac > a.mi' },
            { original: '.cft > span.gr2', live: '.cft > button.gr2' },
        ],
    }],
};
