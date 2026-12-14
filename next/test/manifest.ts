import { infoSection } from './manifest-info';
import { dialogsSection } from './manifest-dialogs';
import { profileSection } from './manifest-profile';
import { publicSection } from './manifest-public';
import { applySection } from './manifest-apply';
import { personnelSection } from './personnel-manifest';
import { recSection } from './rec-manifest';
import { unitsSection } from './units-manifest';
import { adminSection } from './admin-manifest';
import { commandOrgSection } from './command-org-manifest';
import { modpackSection } from './modpack-manifest';
import { opsServersSection } from './ops-servers-manifest';
import { opsMissionsSection } from './ops-missions-manifest';
import { allHomeBoards } from '../src/home-boards';
import { commandRequestsBoards } from '../src/command-requests-boards';
import type { Correspondence, FormControlGlyphClip, GlyphClip, ListedGlyphClip } from './gate-utils';
import type { PickId } from './picks';

export type Board = {
    id: string;
    original: string | null;
    file: string;
    route: string;
    width: number;
    height: number;
    role: string;
    fixture: string;
    correspondences: Correspondence[];
    picks: PickId[];
    root: string;
    ignoredRootClasses: string[];
    glyphClips?: GlyphClip[];
    formControlGlyphClip?: FormControlGlyphClip[];
    formControlGlyphClips?: ListedGlyphClip[];
    listedGlyphClips?: ListedGlyphClip[];
};

export type Section = { id: string; boards: Board[] };

const homeCorrespondences: Record<string, Correspondence[]> = {
    'Home-2-Notifications': [
        { original: '.nls > div.nr:nth-child(4)', live: '.nls > a.nr:nth-child(4)' },
        { original: '.nls > div.nr:nth-child(5)', live: '.nls > a.nr:nth-child(5)' },
    ],
    'Home-8-Applicant': [{ original: '.vh-h > span.av', live: '.vh-h > a.av' }],
};

const requestGlyphClips: Record<string, FormControlGlyphClip[]> = {
    'Cmd-03-1-Request-dialog': [{ x: 617, y: 284, selector: '#request-recipient' }],
    'Cmd-03-3-Request-dialog': [{ x: 752, y: 284, selector: '#request-recipient' }],
    'Cmd-03-8-Request-filled': [{ x: 967, y: 277, selector: '#request-recipient' }, { x: 967, y: 278, selector: '#request-recipient' }, { x: 885, y: 284, selector: '#request-recipient' }, { x: 967, y: 284, selector: '#request-recipient' }],
    'Cmd-24-Request-from-member': [{ x: 311, y: 225, selector: '.m6tb input.ph' }, { x: 311, y: 226, selector: '.m6tb input.ph' }, { x: 311, y: 232, selector: '.m6tb input.ph' }, { x: 752, y: 284, selector: '#request-recipient' }],
    'Cmd-25-Medic-from-member': [{ x: 311, y: 225, selector: '.m6tb input.ph' }, { x: 311, y: 226, selector: '.m6tb input.ph' }, { x: 311, y: 232, selector: '.m6tb input.ph' }],
    'Cmd-23-Requests-history': [{ x: 502, y: 225, selector: '.inp2 input.ph' }, { x: 502, y: 226, selector: '.inp2 input.ph' }],
    'W-Cmd-23-Requests-history-fix': [{ x: 502, y: 225, selector: '.inp2 input.ph' }, { x: 502, y: 226, selector: '.inp2 input.ph' }],
    'Mobile-41-Phone-Request-rank': [{ x: 27, y: 152, selector: '#mobile-recipient' }],
    'Mobile-43-Phone-Request-role': [{ x: 162, y: 122, selector: '#mobile-recipient' }],
};

export const sections: Section[] = [{
    id: 'home',
    boards: allHomeBoards.map(board => ({
        id: board.id, file: board.file, original: board.id === 'Home-1920-Home' ? null : board.file,
        route: `/home/${board.id}`, width: board.width, height: board.height,
        role: board.kind, fixture: board.id, correspondences: homeCorrespondences[board.id] ?? [], picks: ['8B'],
        root: '.vh, .vp', ignoredRootClasses: ['frame', 'loa', 'guest'],
    })),
}, publicSection, applySection, profileSection, dialogsSection, infoSection, personnelSection, recSection, unitsSection, adminSection, commandOrgSection, modpackSection, opsServersSection, opsMissionsSection, {
    id: 'command-requests',
    boards: commandRequestsBoards.map(board => ({
        id: board.id, file: `${board.id}.dc.html`, original: `${board.id}.dc.html`,
        route: `/command-requests/${['Mobile-11-Tablet-Requests', 'Mobile-21-Phone-Requests'].includes(board.id) ? 'Cmd-01-Requests' : /^Mobile-4[1-7]-/.test(board.id) ? `Cmd-03-${Number(board.id.slice(7, 9)) - 40}-Request-dialog` : board.id}`, width: board.width, height: board.height,
        role: 'command', fixture: board.id, correspondences: [
            { original: '.rqf span.gb', live: '.rqf button.gb' },
            { original: '.rqf span.gd', live: '.rqf button.gd' },
            ...(/Requests-history/.test(board.id) ? [
                { original: 'div.hsx', live: 'button.hsx' },
                { original: '.inp2 span.ph', live: '.inp2 input.ph', formControl: true },
            ] : []),
            ...(/^Mobile-4[1-7]-/.test(board.id) ? [
                { original: 'div.fsx', live: 'form.fsx' },
                { original: 'div.dsel', live: 'button.dsel' },
                { original: '.chips span.ph', live: '.chips input.ph', formControl: true },
                { original: '.chips span.cp2', live: '.chips button.cp2' },
                { original: 'div.rsx', live: 'textarea.rsx', formControl: true },
                { original: '.nlx a.wide', live: '.nlx button.wide' },
            ] : []),
            ...(/^Cmd-2[45]-/.test(board.id) ? [
                { original: '.m6tb .inp2 span.ph', live: '.m6tb .inp2 input.ph', formControl: true },
            ] : []),
            ...(/^(Cmd-26-|Mobile-48-)/.test(board.id) ? [
                { original: 'div.dlg3', live: 'form.dlg3' },
                { original: 'div.nlx', live: 'form.nlx' },
                { original: '.chips span.ph', live: '.chips input.ph', formControl: true },
                { original: '.chips span.cp2', live: '.chips button.cp2' },
                { original: '.seg3 span', live: '.seg3 button' },
                { original: '.dft2 a.gb', live: '.dft2 button.gb' },
                { original: '.dft2 a.gd', live: '.dft2 button.gd' },
                { original: '.dh a.ib', live: '.dh button.ib' },
                { original: '.fsh a.ib', live: '.fsh button.ib' },
                { original: '.nlx a.wide', live: '.nlx button.wide' },
            ] : []),
            ...(/^(Cmd-03-|Cmd-24-|Cmd-25-)/.test(board.id) ? [
                { original: 'div.frm', live: 'form.frm' },
                { original: 'div.dsel', live: 'button.dsel' },
                { original: '.chips span.ph', live: '.chips input.ph', formControl: true },
                { original: '.chips span.cp2', live: '.chips button.cp2' },
                { original: 'div.rsx', live: 'textarea.rsx', formControl: true },
                { original: '.dft2 a.gd', live: '.dft2 button.gd' },
                { original: '.dft2 a.gred', live: '.dft2 button.gred' },
            ] : []),
        ], picks: /^Cmd-2[45]-/.test(board.id) ? ['8B', '165-8B'] : ['8B'],
        root: '.vh, .vp', ignoredRootClasses: ['command-requests'], formControlGlyphClip: requestGlyphClips[board.id],
    })),
}];
