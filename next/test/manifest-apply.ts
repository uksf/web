import type { Section } from './manifest';
import type { Correspondence } from './gate-utils';

const signedIn: Correspondence[] = [
    { original: '.vh-h > span.ic', live: '.vh-h > a.ic' },
    { original: '.vh-h > span.av', live: '.vh-h > a.av' },
];
const identityFields: Correspondence[] = [
    { original: '.fld .inp > span.f', live: '.fld .inp > input.f', formControl: true },
    { original: '.dob .dp:nth-child(1) .inp', live: '.dob .dp:nth-child(1) .inp', formControlTextHost: true },
    { original: '.dob .dp:nth-child(2) .inp', live: '.dob .dp:nth-child(2) .inp', formControlTextHost: true },
    { original: '.dob .dp:nth-child(3) .inp', live: '.dob .dp:nth-child(3) .inp', formControlTextHost: true },
    { original: 'section.grp:nth-of-type(3) .fld:last-child > div.inp', live: 'section.grp:nth-of-type(3) .fld:last-child > button.inp' },
];
const submittedFields: Correspondence[] = [
    ...signedIn,
    { original: '.inp.ta > span.f', live: '.inp.ta > textarea.f', formControl: true },
    { original: '.cmt + .fld + .acts > span.btn', live: '.cmt + .fld + .acts > button.btn' },
];

export const applySection: Section = {
    id: 'apply',
    boards: [{
        id: 'Apply-1-Information', file: 'Apply-1-Information.dc.html', original: 'Apply-1-Information.dc.html',
        route: '/apply/information', width: 1440, height: 1380, role: 'applicant', fixture: 'Apply-1-Information',
        correspondences: [], picks: ['7C'], root: '.vh', ignoredRootClasses: ['apply'],
    }, {
        id: 'Apply-5-Discord', file: 'Apply-5-Discord.dc.html', original: 'Apply-5-Discord.dc.html',
        route: '/apply/discord', width: 1440, height: 900, role: 'applicant', fixture: 'Apply-5-Discord',
        correspondences: [
            { original: '.vh-h > span.ic', live: '.vh-h > a.ic' },
            { original: '.vh-h > span.av', live: '.vh-h > a.av' },
            { original: '.frm a.btn', live: '.frm button.btn' },
        ], picks: ['8B-apply-action', '7C'], root: '.vh', ignoredRootClasses: ['apply', 'apply-discord'],
    }, {
        id: 'Apply-11-Steam', file: 'Apply-11-Steam.dc.html', original: 'Apply-11-Steam.dc.html',
        route: '/apply/steam', width: 1440, height: 900, role: 'applicant', fixture: 'Apply-11-Steam',
        correspondences: [
            { original: '.vh-h > span.ic', live: '.vh-h > a.ic' },
            { original: '.vh-h > span.av', live: '.vh-h > a.av' },
            { original: '.frm a.btn', live: '.frm button.btn' },
        ], picks: ['8B-apply-action', '7C'], root: '.vh', ignoredRootClasses: ['apply', 'apply-discord'],
    }, {
        id: 'Apply-12-Communications-loading', file: 'Apply-12-Communications-loading.dc.html', original: 'Apply-12-Communications-loading.dc.html',
        route: '/apply/communications/loading', width: 1440, height: 900, role: 'applicant', fixture: 'Apply-12-Communications-loading',
        correspondences: [
            { original: '.vh-h > span.ic', live: '.vh-h > a.ic' },
            { original: '.vh-h > span.av', live: '.vh-h > a.av' },
        ], picks: ['7C'], root: '.vh', ignoredRootClasses: ['apply', 'apply-discord'],
    }, {
        id: 'Apply-8-Accepted', file: 'Apply-8-Accepted.dc.html', original: 'Apply-8-Accepted.dc.html',
        route: '/apply/accepted', width: 1440, height: 1260, role: 'member', fixture: 'Apply-8-Accepted',
        correspondences: [
            { original: '.vh-h > span.ic', live: '.vh-h > a.ic' },
            { original: '.vh-h > span.av', live: '.vh-h > a.av' },
        ], picks: ['7C'], root: '.vh', ignoredRootClasses: ['apply', 'apply-discord', 'apply-accepted'],
    }, {
        id: 'Mobile-118-Tablet-Apply', file: 'Mobile-118-Tablet-Apply.dc.html', original: 'Mobile-118-Tablet-Apply.dc.html',
        route: '/apply/information', width: 768, height: 1420, role: 'applicant', fixture: 'Mobile-118-Tablet-Apply',
        correspondences: [], picks: ['7C'], root: '.vh', ignoredRootClasses: ['apply'],
    }, {
        id: 'Apply-2-Identity', file: 'Apply-2-Identity.dc.html', original: 'Apply-2-Identity.dc.html',
        route: '/apply/identity', width: 1440, height: 1390, role: 'applicant', fixture: 'Apply-2-Identity',
        correspondences: identityFields, picks: ['7C', '186-D'], glyphClips: [{ x: 464, y: 345, input: 'input[aria-label="Email"]' }, { x: 464, y: 346, input: 'input[aria-label="Email"]' }], root: '.vh', ignoredRootClasses: ['apply', 'apply-step'],
    }, {
        id: 'Apply-10-Identity-passkey', file: 'Apply-10-Identity-passkey.dc.html', original: 'Apply-10-Identity-passkey.dc.html',
        route: '/apply/identity/passkey', width: 1440, height: 1340, role: 'applicant', fixture: 'Apply-10-Identity-passkey',
        correspondences: identityFields, picks: ['7C', '186-D'], glyphClips: [{ x: 464, y: 345, input: 'input[aria-label="Email"]' }, { x: 464, y: 346, input: 'input[aria-label="Email"]' }], root: '.vh', ignoredRootClasses: ['apply', 'apply-step'],
    }, {
        id: 'Apply-3-Email', file: 'Apply-3-Email.dc.html', original: 'Apply-3-Email.dc.html',
        route: '/apply/email', width: 1440, height: 900, role: 'applicant', fixture: 'Apply-3-Email',
        correspondences: [...signedIn, { original: '.fld .inp > span.f', live: '.fld .inp > input.f', formControl: true }, { original: '.frm .acts > span.btn', live: '.frm .acts > button.btn' }], picks: ['7C', '8B-apply-action'], root: '.vh', ignoredRootClasses: ['apply', 'apply-step'],
    }, {
        id: 'Apply-4-TeamSpeak', file: 'Apply-4-TeamSpeak.dc.html', original: 'Apply-4-TeamSpeak.dc.html',
        route: '/apply/teamspeak', width: 1440, height: 900, role: 'applicant', fixture: 'Apply-4-TeamSpeak',
        correspondences: [...signedIn, { original: '.frm .acts .fld > div.inp', live: '.frm .acts .fld > button.inp' }, { original: '.frm .acts > a.btn', live: '.frm .acts > button.btn' }], picks: ['7C', '8B-apply-action'], root: '.vh', ignoredRootClasses: ['apply', 'apply-step'],
    }, {
        id: 'Apply-6-Details', file: 'Apply-6-Details.dc.html', original: 'Apply-6-Details.dc.html',
        route: '/apply/details', width: 1440, height: 1310, role: 'applicant', fixture: 'Apply-6-Details',
        correspondences: [...signedIn, { original: '.fld .inp > span.f', live: '.fld .inp > input.f', formControl: true }, { original: '.inp.ta > span.f', live: '.inp.ta > textarea.f', formControl: true }, { original: 'section.grp:last-of-type .fld > div.inp', live: 'section.grp:last-of-type .fld > button.inp' }, { original: '.nav2 > a.btn:not(.q)', live: '.nav2 > button.btn' }], picks: ['7C'], glyphClips: [{ x: 464, y: 353, input: 'textarea[aria-label="How much experience do you have playing Arma?"]' }], root: '.vh', ignoredRootClasses: ['apply', 'apply-step'],
    }, {
        id: 'Apply-7-Submitted', file: 'Apply-7-Submitted.dc.html', original: 'Apply-7-Submitted.dc.html',
        route: '/apply/submitted', width: 1440, height: 1200, role: 'applicant', fixture: 'Apply-7-Submitted',
        correspondences: submittedFields, picks: ['7C'], root: '.vh', ignoredRootClasses: ['apply', 'apply-step'],
    }, {
        id: 'W-Apply-7-Submitted-fix', file: 'W-Apply-7-Submitted-fix.dc.html', original: 'W-Apply-7-Submitted-fix.dc.html',
        route: '/apply/submitted', width: 1024, height: 1200, role: 'applicant', fixture: 'W-Apply-7-Submitted-fix',
        correspondences: submittedFields, picks: ['7C'], root: '.vh', ignoredRootClasses: ['apply', 'apply-step'],
    }, {
        id: 'Apply-9-Rejected', file: 'Apply-9-Rejected.dc.html', original: 'Apply-9-Rejected.dc.html',
        route: '/apply/rejected', width: 1440, height: 900, role: 'applicant', fixture: 'Apply-9-Rejected',
        correspondences: submittedFields, picks: ['7C'], root: '.vh', ignoredRootClasses: ['apply', 'apply-step'],
    }, {
        id: 'Mobile-14-Phone-Apply', file: 'Mobile-14-Phone-Apply.dc.html', original: 'Mobile-14-Phone-Apply.dc.html',
        route: '/apply/information', width: 375, height: 1880, role: 'applicant', fixture: 'Mobile-14-Phone-Apply',
        correspondences: [], picks: [], root: '.vp', ignoredRootClasses: ['apply', 'apply-phone'],
    }],
};
