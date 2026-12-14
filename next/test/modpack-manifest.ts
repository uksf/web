import type { Board } from './manifest';

export const modpackSection: { id: string; boards: Board[] } = {
    id: 'modpack',
    boards: [{
        id: 'Mod-1-Guide', original: 'Mod-1-Guide.dc.html', file: 'Mod-1-Guide.dc.html',
        route: '/modpack/guide', width: 1440, height: 2700, role: 'admin', fixture: 'Mod-1-Guide',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-2-Releases', original: 'Mod-2-Releases.dc.html', file: 'Mod-2-Releases.dc.html',
        route: '/modpack/releases', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-2-Releases',
        correspondences: [
            { original: '.add10 > a.off', live: '.add10 > button.off' },
            { original: '.mrh > a.gb', live: '.mrh > button.gb' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-3-New-release', original: 'Mod-3-New-release.dc.html', file: 'Mod-3-New-release.dc.html',
        route: '/modpack/releases/new', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-3-New-release',
        correspondences: [
            { original: '.add10 > a.off', live: '.add10 > button.off' },
            { original: '.mrh > a.gb', live: '.mrh > button.gb' },
            { original: 'div.qdl', live: 'form.qdl' },
            { original: '.qft > span.qb', live: '.qft > button.qb' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-4-Dev-build', original: 'Mod-4-Dev-build.dc.html', file: 'Mod-4-Dev-build.dc.html',
        route: '/modpack/dev-builds', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-4-Dev-build',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-5-New-build', original: 'Mod-5-New-build.dc.html', file: 'Mod-5-New-build.dc.html',
        route: '/modpack/dev-builds/new', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-5-New-build',
        correspondences: [
            { original: 'div.qdl', live: 'form.qdl' },
            { original: '.qft > span.qb', live: '.qft > button.qb' },
            { original: 'div.qin:not(.ph)', live: 'button.qin' },
            { original: 'div.qin.ph', live: 'input.qin.ph', kind: 'form control correspondence' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-6-Dev-build-log', original: 'Mod-6-Dev-build-log.dc.html', file: 'Mod-6-Dev-build-log.dc.html',
        route: '/modpack/dev-builds/964/log', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-6-Dev-build-log',
        correspondences: [{ original: '.lgt > a.ib', live: '.lgt > button.ib' }], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-7-RC-build', original: 'Mod-7-RC-build.dc.html', file: 'Mod-7-RC-build.dc.html',
        route: '/modpack/rc-builds', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-7-RC-build',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-8-RC-build-log', original: 'Mod-8-RC-build-log.dc.html', file: 'Mod-8-RC-build-log.dc.html',
        route: '/modpack/rc-builds/5.24.3/2/log', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-8-RC-build-log',
        correspondences: [{ original: '.lgt > a.ib', live: '.lgt > button.ib' }], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-9-Workshop', original: 'Mod-9-Workshop.dc.html', file: 'Mod-9-Workshop.dc.html',
        route: '/modpack/workshop', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-9-Workshop',
        listedGlyphClips: [{ selector: '.inp2 > input', pixels: [[250, 230], [250, 231]] }],
        correspondences: [
            { original: '.inp2 > span', live: '.inp2 > input', kind: 'form control correspondence' },
            { original: '.acts > a.ibn', live: '.acts > button.ibn' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-10-Workshop-info', original: 'Mod-10-Workshop-info.dc.html', file: 'Mod-10-Workshop-info.dc.html',
        route: '/modpack/workshop/info', width: 1440, height: 1270, role: 'admin', fixture: 'Mod-10-Workshop-info',
        listedGlyphClips: [{ selector: '.inp2 > input', pixels: [[250, 230], [250, 231]] }],
        correspondences: [
            { original: '.inp2 > span', live: '.inp2 > input', kind: 'form control correspondence' },
            { original: '.acts > a.ibn', live: '.acts > button.ibn' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-11-Install-mod', original: 'Mod-11-Install-mod.dc.html', file: 'Mod-11-Install-mod.dc.html',
        route: '/modpack/workshop/install', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-11-Install-mod',
        listedGlyphClips: [{ selector: '.inp2 > input', pixels: [[250, 230], [250, 231]] }],
        correspondences: [
            { original: '.inp2 > span', live: '.inp2 > input', kind: 'form control correspondence' },
            { original: '.acts > a.ibn', live: '.acts > button.ibn' },
            { original: 'div.qdl', live: 'form.qdl' },
            { original: '.qft > span.qb', live: '.qft > button.qb' },
            { original: 'div.qin', live: 'input.qin', kind: 'form control correspondence' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-12-Release-draft', original: 'Mod-12-Release-draft.dc.html', file: 'Mod-12-Release-draft.dc.html',
        route: '/modpack/releases/draft', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-12-Release-draft',
        correspondences: [
            { original: '.add10 > a.off', live: '.add10 > button.off' },
            { original: '.mrh > a.gb:not([href])', live: '.mrh > button.gb' },
            { original: '.mrh > a.gd', live: '.mrh > button.gd' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-13-Dev-build-running', original: 'Mod-13-Dev-build-running.dc.html', file: 'Mod-13-Dev-build-running.dc.html',
        route: '/modpack/dev-builds/964', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-13-Dev-build-running',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-14-Release-draft-edit', original: 'Mod-14-Release-draft-edit.dc.html', file: 'Mod-14-Release-draft-edit.dc.html',
        route: '/modpack/releases/draft/edit', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-14-Release-draft-edit',
        correspondences: [
            { original: '.add10 > a.off', live: '.add10 > button.off' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-15-Release-draft-preview', original: 'Mod-15-Release-draft-preview.dc.html', file: 'Mod-15-Release-draft-preview.dc.html',
        route: '/modpack/releases/draft/preview', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-15-Release-draft-preview',
        correspondences: [{ original: '.add10 > a.off', live: '.add10 > button.off' }], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-16-Dev-build-failed', original: 'Mod-16-Dev-build-failed.dc.html', file: 'Mod-16-Dev-build-failed.dc.html',
        route: '/modpack/dev-builds/961', width: 1440, height: 1180, role: 'admin', fixture: 'Mod-16-Dev-build-failed',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-17-Dev-build-failed-log', original: 'Mod-17-Dev-build-failed-log.dc.html', file: 'Mod-17-Dev-build-failed-log.dc.html',
        route: '/modpack/dev-builds/961/log', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-17-Dev-build-failed-log',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-18-Dev-build-cancelled', original: 'Mod-18-Dev-build-cancelled.dc.html', file: 'Mod-18-Dev-build-cancelled.dc.html',
        route: '/modpack/dev-builds/959', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-18-Dev-build-cancelled',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-19-Workshop-intervention', original: 'Mod-19-Workshop-intervention.dc.html', file: 'Mod-19-Workshop-intervention.dc.html',
        route: '/modpack/workshop/intervention', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-19-Workshop-intervention',
        listedGlyphClips: [{ selector: '.inp2 > input', pixels: [[250, 230], [250, 231]] }],
        correspondences: [{ original: '.inp2 > span', live: '.inp2 > input', kind: 'form control correspondence' }, { original: '.acts > a.ibn', live: '.acts > button.ibn' }, { original: '.qft > span.qb', live: '.qft > button.qb' }], picks: ['8B'], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-20-Dev-builds-none', original: 'Mod-20-Dev-builds-none.dc.html', file: 'Mod-20-Dev-builds-none.dc.html',
        route: '/modpack/dev-builds/empty', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-20-Dev-builds-none',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-21-Dev-build-none-selected', original: 'Mod-21-Dev-build-none-selected.dc.html', file: 'Mod-21-Dev-build-none-selected.dc.html',
        route: '/modpack/dev-builds/select', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-21-Dev-build-none-selected',
        correspondences: [], picks: ['164-168-Mod-4-list'], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-22-RC-none', original: 'Mod-22-RC-none.dc.html', file: 'Mod-22-RC-none.dc.html',
        route: '/modpack/rc-builds/empty', width: 1440, height: 1000, role: 'admin', fixture: 'Mod-22-RC-none',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mod-23-Workshop-needs-attention', original: 'Mod-23-Workshop-needs-attention.dc.html', file: 'Mod-23-Workshop-needs-attention.dc.html',
        route: '/modpack/workshop/attention', width: 1440, height: 1250, role: 'admin', fixture: 'Mod-23-Workshop-needs-attention',
        listedGlyphClips: [{ selector: '.inp2 > input', pixels: [[250, 230], [250, 231]] }],
        correspondences: [{ original: '.inp2 > span', live: '.inp2 > input', kind: 'form control correspondence' }, { original: '.acts > a.ibn', live: '.acts > button.ibn' }, { original: '.acts > a.gb', live: '.acts > button.gb' }], picks: ['8B'], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mobile-75-Phone-Guide', original: 'Mobile-75-Phone-Guide.dc.html', file: 'Mobile-75-Phone-Guide.dc.html',
        route: '/modpack/guide', width: 375, height: 1000, role: 'admin', fixture: 'Mobile-75-Phone-Guide',
        correspondences: [
            { original: 'div.pjump', live: 'button.pjump' },
            { original: '.pnav > a.gb', live: '.pnav > button.gb' },
            { original: '.pnav > a.gd', live: '.pnav > button.gd' },
        ], picks: ['8B'], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-76-Phone-Releases', original: 'Mobile-76-Phone-Releases.dc.html', file: 'Mobile-76-Phone-Releases.dc.html',
        route: '/modpack/releases', width: 375, height: 1100, role: 'admin', fixture: 'Mobile-76-Phone-Releases',
        correspondences: [], picks: [], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-77-Phone-Release-open', original: 'Mobile-77-Phone-Release-open.dc.html', file: 'Mobile-77-Phone-Release-open.dc.html',
        route: '/modpack/releases/5.24.2', width: 375, height: 1500, role: 'admin', fixture: 'Mobile-77-Phone-Release-open',
        correspondences: [{ original: '.pm > a.gb', live: '.pm > button.gb' }], picks: [], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-78-Phone-Dev-builds', original: 'Mobile-78-Phone-Dev-builds.dc.html', file: 'Mobile-78-Phone-Dev-builds.dc.html',
        route: '/modpack/dev-builds', width: 375, height: 1000, role: 'admin', fixture: 'Mobile-78-Phone-Dev-builds',
        correspondences: [], picks: [], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-79-Phone-Dev-build-open', original: 'Mobile-79-Phone-Dev-build-open.dc.html', file: 'Mobile-79-Phone-Dev-build-open.dc.html',
        route: '/modpack/dev-builds/963', width: 375, height: 1250, role: 'admin', fixture: 'Mobile-79-Phone-Dev-build-open',
        correspondences: [{ original: '.pnav > a.gb', live: '.pnav > button.gb' }], picks: ['8B'], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-80-Phone-RC-builds', original: 'Mobile-80-Phone-RC-builds.dc.html', file: 'Mobile-80-Phone-RC-builds.dc.html',
        route: '/modpack/rc-builds', width: 375, height: 1000, role: 'admin', fixture: 'Mobile-80-Phone-RC-builds',
        correspondences: [], picks: [], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-81-Phone-RC-build-open', original: 'Mobile-81-Phone-RC-build-open.dc.html', file: 'Mobile-81-Phone-RC-build-open.dc.html',
        route: '/modpack/rc-builds/5.24.3/2', width: 375, height: 1250, role: 'admin', fixture: 'Mobile-81-Phone-RC-build-open',
        correspondences: [{ original: '.pnav > a.gb', live: '.pnav > button.gb' }], picks: ['8B'], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-82-Phone-Workshop', original: 'Mobile-82-Phone-Workshop.dc.html', file: 'Mobile-82-Phone-Workshop.dc.html',
        route: '/modpack/workshop', width: 375, height: 2000, role: 'admin', fixture: 'Mobile-82-Phone-Workshop',
        correspondences: [{ original: '.inp2 > span', live: '.inp2 > input', kind: 'form control correspondence' }, { original: '.pwk .ib', live: '.pwk .ib' }, { original: '.pwk .acts > a.gb, .mws:nth-of-type(4) .acts > a.gd', live: '.pwk .acts > button' }],
        listedGlyphClips: [{ selector: '.inp2 > input', pixels: [[138, 198], [138, 199]] }],
        picks: [], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-83-Phone-Build-log', original: 'Mobile-83-Phone-Build-log.dc.html', file: 'Mobile-83-Phone-Build-log.dc.html',
        route: '/modpack/dev-builds/964/log', width: 375, height: 1000, role: 'admin', fixture: 'Mobile-83-Phone-Build-log',
        correspondences: [{ original: '.ptool > a.ib', live: '.ptool > button.ib' }], picks: [], root: '.vp', ignoredRootClasses: ['modpack-phone'],
    }, {
        id: 'Mobile-108-Tablet-Dev-build', original: 'Mobile-108-Tablet-Dev-build.dc.html', file: 'Mobile-108-Tablet-Dev-build.dc.html',
        route: '/modpack/dev-builds', width: 768, height: 900, role: 'admin', fixture: 'Mobile-108-Tablet-Dev-build',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'Mobile-107-Tablet-Releases', original: 'Mobile-107-Tablet-Releases.dc.html', file: 'Mobile-107-Tablet-Releases.dc.html',
        route: '/modpack/releases', width: 768, height: 1300, role: 'admin', fixture: 'Mobile-107-Tablet-Releases',
        correspondences: [{ original: '.mrh > a.gb', live: '.mrh > button.gb' }], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'W-Mod-1-Guide-fix', original: 'W-Mod-1-Guide-fix.dc.html', file: 'W-Mod-1-Guide-fix.dc.html',
        route: '/modpack/guide', width: 1024, height: 2700, role: 'admin', fixture: 'W-Mod-1-Guide-fix',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }, {
        id: 'W-Mod-12-Release-draft-fix', original: 'W-Mod-12-Release-draft-fix.dc.html', file: 'W-Mod-12-Release-draft-fix.dc.html',
        route: '/modpack/releases/draft', width: 1024, height: 1250, role: 'admin', fixture: 'W-Mod-12-Release-draft-fix',
        correspondences: [
            { original: '.add10 > a.off', live: '.add10 > button.off' },
            { original: '.mrh > a.gb:not([href])', live: '.mrh > button.gb' },
            { original: '.mrh > a.gd', live: '.mrh > button.gd' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['modpack'],
    }],
};
