import type { Section } from './manifest';

export const dialogsSection: Section = {
    id: 'dialogs',
    boards: [
        ['Dialogs-3-Confirmations', 1440, 3450],
        ['Dialogs-4-Messages', 1440, 3020],
        ['Dialogs-6-Connect-TeamSpeak-prompt', 1440, 900],
        ['Dlg-2-Validation-report', 1440, 1180],
        ['Mobile-125-Phone-Confirmation', 375, 812],
        ['Mobile-126-Phone-Message', 375, 812],
        ['Mobile-127-Phone-Connect', 375, 812],
        ['Mobile-131-Phone-New-version', 375, 812],
    ].map(([id, width, height]) => ({
        id, file: `${id}.dc.html`, original: `${id}.dc.html`, route: `/dialogs/${id}`, width, height,
        role: 'dialogs', fixture: id, correspondences: [{ original: '.qft > span.qb', live: '.qft > button.qb' }],
        picks: ['8B'], root: '.vh, .vp', ignoredRootClasses: ['frame', 'dialogs', 'validation'],
    })),
};
