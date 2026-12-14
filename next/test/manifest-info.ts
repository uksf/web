import type { Section } from './manifest';

export const infoSection: Section = {
    id: 'info',
    boards: [{
        id: 'Info-1-Areas', original: 'Info-1-Areas.dc.html', file: 'Info-1-Areas.dc.html',
        route: '/information', width: 1440, height: 900, role: 'member', fixture: 'Info-1-Areas',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-2-About', original: 'Info-2-About.dc.html', file: 'Info-2-About.dc.html',
        route: '/information/about', width: 1440, height: 2360, role: 'member', fixture: 'Info-2-About',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info', 'info-about'],
    }, {
        id: 'Info-3-Docs', original: 'Info-3-Docs.dc.html', file: 'Info-3-Docs.dc.html',
        route: '/information/docs', width: 1440, height: 900, role: 'member', fixture: 'Info-3-Docs',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-4-Docs-folder', original: 'Info-4-Docs-folder.dc.html', file: 'Info-4-Docs-folder.dc.html',
        route: '/information/docs/folder', width: 1440, height: 900, role: 'member', fixture: 'Info-4-Docs-folder',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-5-Docs-document', original: 'Info-5-Docs-document.dc.html', file: 'Info-5-Docs-document.dc.html',
        route: '/information/docs/document', width: 1440, height: 900, role: 'member', fixture: 'Info-5-Docs-document',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-6-Docs-editing', original: 'Info-6-Docs-editing.dc.html', file: 'Info-6-Docs-editing.dc.html',
        route: '/information/docs/editing', width: 1440, height: 900, role: 'member', fixture: 'Info-6-Docs-editing',
        correspondences: [{ original: '.dm a.gd', live: '.dm button.gd' }], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-7-Docs-new-folder', original: 'Info-7-Docs-new-folder.dc.html', file: 'Info-7-Docs-new-folder.dc.html',
        route: '/information/docs/new-folder', width: 1440, height: 900, role: 'member', fixture: 'Info-7-Docs-new-folder',
        correspondences: [
            { original: '.dlg3', live: 'form.dlg3' }, { original: '.dh > span.ib', live: '.dh > button.ib' },
            { original: '.inp2 > span:first-child', live: '.inp2 > input', formControl: true },
            { original: 'div.inp2:has(.mi)', live: 'button.inp2' },
            { original: 'div.ph2', live: 'button.ph2' }, { original: '.chp > i.mi', live: '.chp > button.mi' },
            { original: 'span.ck', live: 'button.ck' }, { original: '.dft2 > span.gd', live: '.dft2 > button.gd' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-8-Boards', original: 'Info-8-Boards.dc.html', file: 'Info-8-Boards.dc.html',
        route: '/information/boards', width: 1440, height: 900, role: 'member', fixture: 'Info-8-Boards',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-9-Boards-menu', original: 'Info-9-Boards-menu.dc.html', file: 'Info-9-Boards-menu.dc.html',
        route: '/information/boards/menu', width: 1440, height: 900, role: 'member', fixture: 'Info-9-Boards-menu',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-10-Board-create', original: 'Info-10-Board-create.dc.html', file: 'Info-10-Board-create.dc.html',
        route: '/information/boards/create', width: 1440, height: 900, role: 'member', fixture: 'Info-10-Board-create',
        correspondences: [
            { original: '.dlg3', live: 'form.dlg3' }, { original: '.dh > span.ib', live: '.dh > button.ib' },
            { original: '.inp2 > span:first-child', live: '.inp2 > input', formControl: true },
            { original: 'div.inp2:has(.mi)', live: 'button.inp2' }, { original: '.sws > span.sw', live: '.sws > button.sw' },
            { original: 'div.ph2', live: 'button.ph2' }, { original: 'span.ck', live: 'button.ck' },
            { original: '.dft2 > span.gd', live: '.dft2 > button.gd' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-11-Board', original: 'Info-11-Board.dc.html', file: 'Info-11-Board.dc.html',
        route: '/information/boards/board', width: 1440, height: 900, role: 'member', fixture: 'Info-11-Board',
        correspondences: [{ original: 'div.nc', live: 'input.nc', formControl: true }, { original: 'span.gd', live: 'button.gd' }], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-12-Card-details', original: 'Info-12-Card-details.dc.html', file: 'Info-12-Card-details.dc.html',
        route: '/information/boards/board/card', width: 1440, height: 900, role: 'member', fixture: 'Info-12-Card-details',
        glyphClips: [{ input: 'input.cin', x: 407, y: 583 }],
        correspondences: [{ original: 'div.nc', live: 'input.nc', formControl: true }, { original: '.kbh span.gd', live: '.kbh button.gd' }, { original: 'div.dd2', live: 'button.dd2' }, { original: 'div.cin', live: 'input.cin', formControl: true }, { original: 'span.dl', live: 'button.dl' }, { original: '.dft span.gd', live: '.dft button.gd' }], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-13-Board-settings', original: 'Info-13-Board-settings.dc.html', file: 'Info-13-Board-settings.dc.html',
        route: '/information/boards/settings', width: 1440, height: 900, role: 'member', fixture: 'Info-13-Board-settings',
        correspondences: [
            { original: 'div.nc', live: 'input.nc', formControl: true }, { original: 'span.gd', live: 'button.gd' },
            { original: '.dlg3', live: 'form.dlg3' }, { original: '.dh > span.ib', live: '.dh > button.ib' },
            { original: '.inp2 > span.v', live: '.inp2 > input', formControl: true },
            { original: 'div.inp2:has(.mi)', live: 'button.inp2' }, { original: '.sws > span.sw', live: '.sws > button.sw' },
            { original: 'div.ph2', live: 'button.ph2' }, { original: 'span.ck', live: 'button.ck' },
            { original: '.chp > i.mi', live: '.chp > button.mi' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-16-Docs-new-document', original: 'Info-16-Docs-new-document.dc.html', file: 'Info-16-Docs-new-document.dc.html',
        route: '/information/docs/new-document', width: 1440, height: 900, role: 'member', fixture: 'Info-16-Docs-new-document',
        correspondences: [
            { original: '.dlg3', live: 'form.dlg3' }, { original: '.dh > span.ib', live: '.dh > button.ib' },
            { original: '.inp2 > span:first-child:not(.v)', live: '.inp2 > input', formControl: true },
            { original: 'div.inp2:has(.mi)', live: 'button.inp2' }, { original: 'div.ph2', live: 'button.ph2' },
            { original: '.dft2 > span.gd', live: '.dft2 > button.gd' },
        ], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-17-Boards-empty', original: 'Info-17-Boards-empty.dc.html', file: 'Info-17-Boards-empty.dc.html',
        route: '/information/boards/empty', width: 1440, height: 900, role: 'member', fixture: 'Info-17-Boards-empty',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-18-Board-access-denied', original: 'Info-18-Board-access-denied.dc.html', file: 'Info-18-Board-access-denied.dc.html',
        route: '/information/boards/denied', width: 1440, height: 900, role: 'member', fixture: 'Info-18-Board-access-denied',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Info-19-Docs-tree-hidden', original: 'Info-19-Docs-tree-hidden.dc.html', file: 'Info-19-Docs-tree-hidden.dc.html',
        route: '/information/docs/tree-hidden', width: 1440, height: 900, role: 'member', fixture: 'Info-19-Docs-tree-hidden',
        correspondences: [], picks: [], root: '.vh', ignoredRootClasses: ['info'],
    }, {
        id: 'Mobile-24-Phone-Information', original: 'Mobile-24-Phone-Information.dc.html', file: 'Mobile-24-Phone-Information.dc.html',
        route: '/information', width: 375, height: 1110, role: 'member', fixture: 'Mobile-24-Phone-Information',
        correspondences: [], picks: [], root: '.vp', ignoredRootClasses: ['info', 'info-phone'],
    }, {
        id: 'Mobile-25-Phone-Docs', original: 'Mobile-25-Phone-Docs.dc.html', file: 'Mobile-25-Phone-Docs.dc.html',
        route: '/information/docs', width: 375, height: 812, role: 'member', fixture: 'Mobile-25-Phone-Docs',
        correspondences: [], picks: [], root: '.vp', ignoredRootClasses: ['info', 'info-phone'],
    }, {
        id: 'Mobile-26-Phone-Docs-document', original: 'Mobile-26-Phone-Docs-document.dc.html', file: 'Mobile-26-Phone-Docs-document.dc.html',
        route: '/information/docs/document', width: 375, height: 1040, role: 'member', fixture: 'Mobile-26-Phone-Docs-document',
        correspondences: [], picks: [], root: '.vp', ignoredRootClasses: ['info', 'info-phone'],
    }, {
        id: 'Mobile-27-Phone-Boards', original: 'Mobile-27-Phone-Boards.dc.html', file: 'Mobile-27-Phone-Boards.dc.html',
        route: '/information/boards', width: 375, height: 1410, role: 'member', fixture: 'Mobile-27-Phone-Boards',
        correspondences: [], picks: [], root: '.vp', ignoredRootClasses: ['info', 'info-phone'],
    }, {
        id: 'Mobile-28-Phone-Board', original: 'Mobile-28-Phone-Board.dc.html', file: 'Mobile-28-Phone-Board.dc.html',
        route: '/information/boards/board', width: 375, height: 812, role: 'member', fixture: 'Mobile-28-Phone-Board',
        correspondences: [{ original: 'div.nc', live: 'input.nc', formControl: true }, { original: 'span.gd', live: 'button.gd' }], picks: [], root: '.vp', ignoredRootClasses: ['info', 'info-phone'],
    }, {
        id: 'Mobile-29-Phone-Card-details', original: 'Mobile-29-Phone-Card-details.dc.html', file: 'Mobile-29-Phone-Card-details.dc.html',
        route: '/information/boards/board/card', width: 375, height: 812, role: 'member', fixture: 'Mobile-29-Phone-Card-details',
        glyphClips: [{ input: 'input.cin', x: 27, y: 620 }],
        correspondences: [{ original: 'div.nc', live: 'input.nc', formControl: true }, { original: '.pnc span.gd', live: '.pnc button.gd' }, { original: 'div.dd2', live: 'button.dd2' }, { original: 'div.cin', live: 'input.cin', formControl: true }, { original: 'span.dl', live: 'button.dl' }, { original: '.dft span.gd', live: '.dft button.gd' }], picks: [], root: '.vp', ignoredRootClasses: ['info', 'info-phone'],
    }],
};
