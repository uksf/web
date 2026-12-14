import type { Section } from './manifest';
import type { GlyphClip } from './gate-utils';

const emailClip = (points: [number, number][]): GlyphClip[] => points.map(([x, y]) => ({ x, y, input: 'input#email' }));

export const publicSection: Section = {
    id: 'public',
    boards: [{
        id: 'Public-1-Home', file: 'Public-1-Home.dc.html', original: 'Public-1-Home.dc.html',
        route: '/public/home', width: 1440, height: 991, role: 'public', fixture: 'Public-1-Home',
        correspondences: [
            { original: '.cta > span:nth-child(1)', live: '.cta > a:nth-child(1)' },
            { original: '.cta > span:nth-child(2)', live: '.cta > a:nth-child(2)' },
            { original: '.cm:nth-child(2) .cr > span.btn', live: '.cm:nth-child(2) .cr > a.btn' },
            { original: '.cm:nth-child(3) .cr > span.btn', live: '.cm:nth-child(3) .cr > a.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['public-home'],
    }, {
        id: 'Mobile-117-Tablet-Sign-in', file: 'Mobile-117-Tablet-Sign-in.dc.html', original: 'Mobile-117-Tablet-Sign-in.dc.html',
        route: '/public/sign-in', width: 768, height: 1024, role: 'public', fixture: 'Mobile-117-Tablet-Sign-in',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[229, 489]]),
    }, {
        id: 'Mobile-69-Phone-Reset-password', file: 'Mobile-69-Phone-Reset-password.dc.html', original: 'Mobile-69-Phone-Reset-password.dc.html',
        route: '/public/reset', width: 375, height: 812, role: 'public', fixture: 'Mobile-69-Phone-Reset-password',
        correspondences: [
            { original: '.pn > div.stack', live: '.pn > form.stack' },
            { original: '.fld .inp > span.f', live: '.fld .inp > input.f', kind: 'form-control' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vp', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[48, 220], [48, 221]]),
    }, {
        id: 'Mobile-70-Phone-Check-email', file: 'Mobile-70-Phone-Check-email.dc.html', original: 'Mobile-70-Phone-Check-email.dc.html',
        route: '/public/reset-requested', width: 375, height: 812, role: 'public', fixture: 'Mobile-70-Phone-Check-email',
        correspondences: [], picks: ['8B'], root: '.vp', ignoredRootClasses: ['sign-in'],
    }, {
        id: 'Mobile-71-Phone-New-password', file: 'Mobile-71-Phone-New-password.dc.html', original: 'Mobile-71-Phone-New-password.dc.html',
        route: '/public/reset/password', width: 375, height: 812, role: 'public', fixture: 'Mobile-71-Phone-New-password',
        correspondences: [
            { original: '.pn > div.stack', live: '.pn > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(3) .inp > span.f', live: '.fld:nth-child(3) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vp', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[48, 220], [48, 221]]),
    }, {
        id: 'Mobile-23-Phone-About', file: 'Mobile-23-Phone-About.dc.html', original: 'Mobile-23-Phone-About.dc.html',
        route: '/public/about', width: 375, height: 3560, role: 'public', fixture: 'Mobile-23-Phone-About',
        correspondences: [], picks: ['8B'], root: '.vp', ignoredRootClasses: ['public-about'],
    }, {
        id: 'Mobile-13-Phone-Sign-in', file: 'Mobile-13-Phone-Sign-in.dc.html', original: 'Mobile-13-Phone-Sign-in.dc.html',
        route: '/public/sign-in', width: 375, height: 812, role: 'public', fixture: 'Mobile-13-Phone-Sign-in',
        correspondences: [
            { original: '.pn > div.stack', live: '.pn > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vp', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[48, 220]]),
    }, {
        id: 'W-Public-2-Sign-in-fix', file: 'W-Public-2-Sign-in-fix.dc.html', original: 'W-Public-2-Sign-in-fix.dc.html',
        route: '/public/sign-in', width: 1024, height: 900, role: 'public', fixture: 'W-Public-2-Sign-in-fix',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[141, 427]]),
    }, {
        id: 'Public-2-Sign-in', file: 'Public-2-Sign-in.dc.html', original: 'Public-2-Sign-in.dc.html',
        route: '/public/sign-in', width: 1440, height: 900, role: 'public', fixture: 'Public-2-Sign-in',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[231, 427]]),
    }, {
        id: 'Public-3-Sign-in-filled', file: 'Public-3-Sign-in-filled.dc.html', original: 'Public-3-Sign-in-filled.dc.html',
        route: '/public/sign-in/filled', width: 1440, height: 900, role: 'public', fixture: 'Public-3-Sign-in-filled',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[231, 427], [231, 428]]),
    }, {
        id: 'Public-4-Sign-in-error', file: 'Public-4-Sign-in-error.dc.html', original: 'Public-4-Sign-in-error.dc.html',
        route: '/public/sign-in/error', width: 1440, height: 900, role: 'public', fixture: 'Public-4-Sign-in-error',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[231, 413], [231, 414]]),
    }, {
        id: 'Public-5-Request-reset', file: 'Public-5-Request-reset.dc.html', original: 'Public-5-Request-reset.dc.html',
        route: '/public/reset', width: 1440, height: 900, role: 'public', fixture: 'Public-5-Request-reset',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld .inp > span.f', live: '.fld .inp > input.f', kind: 'form-control' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[231, 488], [231, 489]]),
    }, {
        id: 'Public-7-Reset-password', file: 'Public-7-Reset-password.dc.html', original: 'Public-7-Reset-password.dc.html',
        route: '/public/reset/password', width: 1440, height: 900, role: 'public', fixture: 'Public-7-Reset-password',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(3) .inp > span.f', live: '.fld:nth-child(3) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[231, 384], [231, 385]]),
    }, {
        id: 'Public-9-Reset-password-mismatch', file: 'Public-9-Reset-password-mismatch.dc.html', original: 'Public-9-Reset-password-mismatch.dc.html',
        route: '/public/reset/mismatch', width: 1440, height: 900, role: 'public', fixture: 'Public-9-Reset-password-mismatch',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(3) .inp > span.f', live: '.fld:nth-child(3) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[231, 371], [231, 372]]),
    }, {
        id: 'Public-10-Reset-password-failed', file: 'Public-10-Reset-password-failed.dc.html', original: 'Public-10-Reset-password-failed.dc.html',
        route: '/public/reset/failed', width: 1440, height: 900, role: 'public', fixture: 'Public-10-Reset-password-failed',
        correspondences: [
            { original: '.fm > div.stack', live: '.fm > form.stack' },
            { original: '.fld:nth-child(1) .inp > span.f', live: '.fld:nth-child(1) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(2) .inp > span.f', live: '.fld:nth-child(2) .inp > input.f', kind: 'form-control' },
            { original: '.fld:nth-child(3) .inp > span.f', live: '.fld:nth-child(3) .inp > input.f', kind: 'form-control' },
            { original: '.inp > i.mi', live: '.inp > button.mi' },
            { original: '.stack > a.btn', live: '.stack > button.btn' },
        ], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
        glyphClips: emailClip([[231, 384], [231, 385]]),
    }, {
        id: 'Public-6-Reset-requested', file: 'Public-6-Reset-requested.dc.html', original: 'Public-6-Reset-requested.dc.html',
        route: '/public/reset-requested', width: 1440, height: 900, role: 'public', fixture: 'Public-6-Reset-requested',
        correspondences: [], picks: ['8B'], root: '.vh', ignoredRootClasses: ['sign-in'],
    }, {
        id: 'Public-8-About', file: 'Public-8-About.dc.html', original: 'Public-8-About.dc.html',
        route: '/public/about', width: 1440, height: 2360, role: 'public', fixture: 'Public-8-About',
        correspondences: [], picks: ['8B'], root: '.vh', ignoredRootClasses: ['public-about'],
    }],
};
