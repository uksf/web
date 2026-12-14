import type { Section } from './manifest';

export const commandOrgPhoneBoards: Section['boards'] = [{
        id: 'Mobile-52-Phone-Members', original: 'Mobile-52-Phone-Members.dc.html', file: 'Mobile-52-Phone-Members.dc.html',
        route: '/command/phone/members', width: 375, height: 1250, role: 'command', fixture: 'Mobile-52-Phone-Members',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.inp2 > span.ph', live: '.inp2 > input.ph', formControl: true },
            { original: '.m6seg > span', live: '.m6seg > button' },
        ],
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[199, 193], [199, 194], [199, 200]] }],
    }, {
        id: 'Mobile-53-Phone-Members-by-unit', original: 'Mobile-53-Phone-Members-by-unit.dc.html', file: 'Mobile-53-Phone-Members-by-unit.dc.html',
        route: '/command/phone/members/grouped', width: 375, height: 1250, role: 'command', fixture: 'Mobile-53-Phone-Members-by-unit',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.inp2 > span.ph', live: '.inp2 > input.ph', formControl: true },
            { original: '.m6seg > span', live: '.m6seg > button' },
            { original: '.mBl > div.m7u', live: '.mBl > button.m7u' },
        ],
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[199, 193], [199, 194], [199, 200]] }],
    }, {
        id: 'Mobile-54-Phone-Member-open', original: 'Mobile-54-Phone-Member-open.dc.html', file: 'Mobile-54-Phone-Member-open.dc.html',
        route: '/command/phone/members/member/Sgt.Holloway.P', width: 375, height: 920, role: 'command', fixture: 'Mobile-54-Phone-Member-open',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.inp2 > span.ph', live: '.inp2 > input.ph', formControl: true },
            { original: '.m6seg > span', live: '.m6seg > button' },
            { original: '.mBl > div.m7u', live: '.mBl > button.m7u' },
        ],
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[199, 193], [199, 194], [199, 200]] }],
    }, {
        id: 'Mobile-55-Phone-Member-outside-SFM', original: 'Mobile-55-Phone-Member-outside-SFM.dc.html', file: 'Mobile-55-Phone-Member-outside-SFM.dc.html',
        route: '/command/phone/members/member/LCpl.Fairbairn.G', width: 375, height: 812, role: 'command', fixture: 'Mobile-55-Phone-Member-outside-SFM',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.inp2 > span.ph', live: '.inp2 > input.ph', formControl: true },
            { original: '.m6seg > span', live: '.m6seg > button' },
            { original: '.mBl > div.m7u', live: '.mBl > button.m7u' },
        ],
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[199, 193], [199, 194], [199, 200]] }],
    }, {
        id: 'Mobile-56-Phone-Member-no-troop', original: 'Mobile-56-Phone-Member-no-troop.dc.html', file: 'Mobile-56-Phone-Member-no-troop.dc.html',
        route: '/command/phone/members/member/Sgt.Holloway.P/unattached', width: 375, height: 920, role: 'command', fixture: 'Mobile-56-Phone-Member-no-troop',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.inp2 > span.ph', live: '.inp2 > input.ph', formControl: true },
            { original: '.m6seg > span', live: '.m6seg > button' },
            { original: '.mBl > div.m7u', live: '.mBl > button.m7u' },
        ],
        formControlGlyphClips: [{ selector: '.inp2 > input.ph', pixels: [[199, 193], [199, 194], [199, 200]] }],
    }, {
        id: 'Mobile-57-Phone-Units', original: 'Mobile-57-Phone-Units.dc.html', file: 'Mobile-57-Phone-Units.dc.html',
        route: '/command/phone/units', width: 375, height: 1000, role: 'command', fixture: 'Mobile-57-Phone-Units',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.u7m .m6seg > a', live: '.u7m .m6seg > button' },
            { original: '.u7t > div.u7n', live: '.u7t > button.u7n' },
        ],
    }, {
        id: 'Mobile-58-Phone-Unit-open', original: 'Mobile-58-Phone-Unit-open.dc.html', file: 'Mobile-58-Phone-Unit-open.dc.html',
        route: '/command/phone/units/air-troop', width: 375, height: 1000, role: 'command', fixture: 'Mobile-58-Phone-Unit-open',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.u7m .m6seg > a', live: '.u7m .m6seg > button' },
            { original: '.u7t > div.u7n', live: '.u7t > button.u7n' },
            { original: '.o6t > span.gd', live: '.o6t > button.gd' },
            { original: '.u7q .inp2 > span.val', live: '.u7q .inp2 > input.val', formControl: true },
            { original: '.u7q .inp2 > span.val', live: '#unit-name', formControl: true },
            { original: '.u7q .inp2 > span.val', live: '#unit-shortName', formControl: true },
            { original: '.u7q .inp2 > span.ph', live: '.u7q .inp2 > input.ph', formControl: true },
            { original: '.u7q .inp2 > span.val', live: '.u7q .inp2 > button.val' },
        ],
        formControlGlyphClips: [
            { selector: '#unit-name', pixels: [[27, 206]] },
            { selector: '#unit-shortName', pixels: [[27, 282]] },
        ],
    }, {
        id: 'Mobile-59-Phone-Add-unit', original: 'Mobile-59-Phone-Add-unit.dc.html', file: 'Mobile-59-Phone-Add-unit.dc.html',
        route: '/command/phone/units/add', width: 375, height: 1000, role: 'command', fixture: 'Mobile-59-Phone-Add-unit',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.u7m .m6seg > a', live: '.u7m .m6seg > button' },
            { original: '.u7t > div.u7n', live: '.u7t > button.u7n' },
            { original: '.o6t > span.gd', live: '.o6t > button.gd' },
            { original: '.u7q .inp2 > span.ph', live: '.u7q .inp2 > input.ph', formControl: true },
            { original: '.u7q .inp2 > span.val', live: '.u7q .inp2 > button.val' },
        ],
    }, {
        id: 'Mobile-60-Phone-Ranks', original: 'Mobile-60-Phone-Ranks.dc.html', file: 'Mobile-60-Phone-Ranks.dc.html',
        route: '/command/phone/ranks', width: 375, height: 1000, role: 'command', fixture: 'Mobile-60-Phone-Ranks',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [], correspondences: [],
    }, {
        id: 'Mobile-61-Phone-Rank-open', original: 'Mobile-61-Phone-Rank-open.dc.html', file: 'Mobile-61-Phone-Rank-open.dc.html',
        route: '/command/phone/ranks/corporal', width: 375, height: 1000, role: 'command', fixture: 'Mobile-61-Phone-Rank-open',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.o6t > span.gd', live: '.o6t > button.gd' },
            { original: '.u7q .inp2 > span.val', live: '.u7q .inp2 > input.val', formControl: true },
            { original: '.u7q .inp2 > span.val', live: '#rank-phone-2', formControl: true },
        ],
        formControlGlyphClips: [{ selector: '#rank-phone-2', pixels: [[43, 356], [43, 357]] }],
    }, {
        id: 'Mobile-62-Phone-Add-rank', original: 'Mobile-62-Phone-Add-rank.dc.html', file: 'Mobile-62-Phone-Add-rank.dc.html',
        route: '/command/phone/ranks/add', width: 375, height: 1000, role: 'command', fixture: 'Mobile-62-Phone-Add-rank',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.o6t > span.gd', live: '.o6t > button.gd' },
            { original: '.u7q .inp2 > span.ph', live: '.u7q .inp2 > input.ph', formControl: true },
        ],
    }, {
        id: 'Mobile-63-Phone-Roles', original: 'Mobile-63-Phone-Roles.dc.html', file: 'Mobile-63-Phone-Roles.dc.html',
        route: '/command/phone/roles', width: 375, height: 1000, role: 'command', fixture: 'Mobile-63-Phone-Roles',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [], correspondences: [],
    }, {
        id: 'Mobile-64-Phone-Role-open', original: 'Mobile-64-Phone-Role-open.dc.html', file: 'Mobile-64-Phone-Role-open.dc.html',
        route: '/command/phone/roles/combat-medic', width: 375, height: 1000, role: 'command', fixture: 'Mobile-64-Phone-Role-open',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.o6t > span.gd', live: '.o6t > button.gd' },
            { original: '.u7q .inp2 > span.val', live: '.u7q .inp2 > input.val', formControl: true },
        ],
    }, {
        id: 'Mobile-65-Phone-Add-role', original: 'Mobile-65-Phone-Add-role.dc.html', file: 'Mobile-65-Phone-Add-role.dc.html',
        route: '/command/phone/roles/add', width: 375, height: 1000, role: 'command', fixture: 'Mobile-65-Phone-Add-role',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.o6t > span.gd', live: '.o6t > button.gd' },
            { original: '.u7q .inp2 > span.ph', live: '.u7q .inp2 > input.ph', formControl: true },
        ],
    }, {
        id: 'Mobile-66-Phone-Training', original: 'Mobile-66-Phone-Training.dc.html', file: 'Mobile-66-Phone-Training.dc.html',
        route: '/command/phone/training', width: 375, height: 1000, role: 'command', fixture: 'Mobile-66-Phone-Training',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [], correspondences: [],
    }, {
        id: 'Mobile-67-Phone-Training-open', original: 'Mobile-67-Phone-Training-open.dc.html', file: 'Mobile-67-Phone-Training-open.dc.html',
        route: '/command/phone/training/sniper', width: 375, height: 1000, role: 'command', fixture: 'Mobile-67-Phone-Training-open',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.o6t > span.gd', live: '.o6t > button.gd' },
            { original: '.u7q .inp2 > span.val', live: '.u7q .inp2 > input.val', formControl: true },
            { original: '.u7q .inp2 > span.val', live: '.u7q .inp2 > button.val' },
        ],
    }, {
        id: 'Mobile-68-Phone-Add-training', original: 'Mobile-68-Phone-Add-training.dc.html', file: 'Mobile-68-Phone-Add-training.dc.html',
        route: '/command/phone/training/add', width: 375, height: 1000, role: 'command', fixture: 'Mobile-68-Phone-Add-training',
        root: '.vp', ignoredRootClasses: ['command-org', 'command-org-phone'], picks: [],
        correspondences: [
            { original: '.o6t > span.gd', live: '.o6t > button.gd' },
            { original: '.u7q .inp2 > span.ph', live: '.u7q .inp2 > input.ph', formControl: true },
            { original: '.u7q .inp2 > span.val', live: '.u7q .inp2 > button.val' },
        ],
    }];
