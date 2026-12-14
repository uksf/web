import type { Section } from './manifest';
import { profileBoards } from '../src/profile-boards';

export const profileSection: Section = {
    id: 'profile',
    boards: profileBoards.filter(board => ['Profile-1-Mine', 'W-Profile-1-Mine-fix', 'Mobile-119-Tablet-Profile', 'Mobile-15-Phone-Profile'].includes(board.id) || ['phone-profile-menu', 'applicant', 'discharged', 'discharged-public', 'member', 'member-public', 'change-name', 'teamspeak-connected', 'teamspeak-failed', 'passkey-remove', 'passkeys-unsupported', 'teamspeak-code', 'teamspeak-select', 'change-password'].includes(board.fixture)).map(board => ({
        ...board, file: `${board.id}.dc.html`, original: `${board.id}.dc.html`,
        correspondences: board.fixture === 'applicant' ? [
            { original: '.cnr:nth-of-type(1) > span.btn', live: '.cnr:nth-of-type(1) > button.btn' },
            { original: '.cnr:nth-of-type(2) > span.btn', live: '.cnr:nth-of-type(2) > button.btn' },
            { original: 'span.btn.wide', live: 'button.btn.wide' },
        ] : ['Profile-1-Mine', 'W-Profile-1-Mine-fix', 'Mobile-119-Tablet-Profile', 'Mobile-15-Phone-Profile'].includes(board.id) || ['change-name', 'teamspeak-connected', 'teamspeak-failed', 'passkey-remove', 'passkeys-unsupported', 'teamspeak-code', 'teamspeak-select', 'change-password'].includes(board.fixture) ? [
            { original: '.cnr:nth-of-type(1) > span.btn', live: '.cnr:nth-of-type(1) > button.btn' },
            { original: '.cnr:nth-of-type(2) > span.btn', live: '.cnr:nth-of-type(2) > button.btn' },
            { original: '.st:nth-of-type(1) > span.cb', live: '.st:nth-of-type(1) > button.cb' },
            { original: '.st:nth-of-type(2) > span.cb', live: '.st:nth-of-type(2) > button.cb' },
            { original: '.st:nth-of-type(3) > span.cb', live: '.st:nth-of-type(3) > button.cb' },
            { original: '.kr > i.km', live: '.kr > button.km' },
            { original: 'span.btn.wide', live: 'button.btn.wide' },
            ...(board.fixture === 'change-password' ? [
                { original: 'div.dlg', live: 'form.dlg' },
                ...[1,2,3].map(index => ({ original: `.dlg > .fld:nth-of-type(${index}) > .pwi`, live: `.dlg > .fld:nth-of-type(${index}) > .pwi`, formControlTextHost: true })),
                { original: '.pwi i.pw', live: '.pwi button.pw' },
                { original: '.dbt a.btn:not(.q)', live: '.dbt button.btn:not(.q)' },
            ] : []),
            ...(board.fixture === 'teamspeak-select' ? [
                { original: 'div.dlg', live: 'form.dlg' },
                { original: '.fld > div.inp', live: '.fld > button.inp' },
                { original: '.dbt a.btn:not(.q)', live: '.dbt button.btn:not(.q)' },
            ] : []),
            ...(board.fixture === 'teamspeak-code' ? [
                { original: 'div.dlg', live: 'form.dlg' },
                { original: '.fld > div.inp', live: '.fld > input.inp', formControl: true },
            ] : []),
            ...(board.fixture === 'passkey-remove' ? [{ original: '.dbt > a.btn:not(.q)', live: '.dbt > button.btn:not(.q)' }] : []),
            ...(board.fixture === 'change-name' ? [
                { original: 'div.dlg', live: 'form.dlg' },
                { original: '.fr .fld:nth-child(1) > div.inp', live: '.fr .fld:nth-child(1) > input.inp', formControl: true },
                { original: '.fr .fld:nth-child(2) > div.inp', live: '.fr .fld:nth-child(2) > input.inp', formControl: true },
                { original: '.dbt > a.btn:not(.q)', live: '.dbt > button.btn:not(.q)' },
            ] : []),
        ] : [], picks: ['8B'], root: board.id === 'Mobile-15-Phone-Profile' || board.fixture === 'phone-profile-menu' ? '.vp' : '.vh', ignoredRootClasses: ['profile-mine', 'profile-member', 'profile-dialog', 'profile-phone'],
    })),
};
