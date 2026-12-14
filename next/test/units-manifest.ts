import type { Board, Section } from './manifest';

const desk = { role: 'member', root: '.vh', ignoredRootClasses: ['units'] };
const phone = { width: 375, role: 'member', root: '.vp', ignoredRootClasses: ['unitsp'] };

const board = (id: string, width: number, height: number, route: string, base: typeof desk | typeof phone): Board => ({
    id, file: `${id}.dc.html`, original: `${id}.dc.html`, route, width, height, fixture: id, correspondences: [], picks: ['8B'], ...base,
});

export const unitsSection: Section = {
    id: 'units',
    boards: [
        board('Units-1-ORBAT', 1900, 1200, '/units', desk),
        board('Units-2-Secondary', 1440, 820, '/units/secondary', desk),
        board('Units-3-Auxiliary', 1440, 960, '/units/auxiliary', desk),
        board('Units-4-Unit', 1440, 900, '/units/unit/air-troop', desk),
        board('Mobile-30-Phone-ORBAT', 375, 2000, '/units', phone),
        board('Mobile-31-Phone-Unit', 375, 812, '/units/unit/air-troop', phone),
    ],
};
