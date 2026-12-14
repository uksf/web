import type { Layout, PersonnelTab } from './ui/personnel-frame';

export type PersonnelView = 'roster' | 'loas' | 'loa-open' | 'no-matches' | 'next-op' | 'next-training' | 'date' | 'new' | 'new-late' | 'new-invalid' | 'discharges' | 'discharge-open';
export type PersonnelBoard = { id: string; view: PersonnelView; layout: Layout; width: number; height: number; page: number; sand: 'roster' | 'loas' | 'discharges' | 'phone-roster' | 'phone-loas' | 'phone-discharges' };

export const viewRoutes: Record<PersonnelView, string> = {
    roster: '/personnel/roster',
    loas: '/personnel/loas',
    'loa-open': '/personnel/loas/whitlock',
    'no-matches': '/personnel/loas/filter/Zimmerman',
    'next-op': '/personnel/loas/next-op',
    'next-training': '/personnel/loas/next-training',
    date: '/personnel/loas/date/2026-11-12',
    new: '/personnel/loas/new',
    'new-late': '/personnel/loas/new/late',
    'new-invalid': '/personnel/loas/new/invalid',
    discharges: '/personnel/discharges',
    'discharge-open': '/personnel/discharges/ruben',
};

export const viewTabs: Record<PersonnelView, PersonnelTab> = {
    roster: 'roster', loas: 'loas', 'loa-open': 'loas', 'no-matches': 'loas', 'next-op': 'loas', 'next-training': 'loas', date: 'loas',
    new: 'loas', 'new-late': 'loas', 'new-invalid': 'loas', discharges: 'discharges', 'discharge-open': 'discharges',
};

const desk = (id: string, view: PersonnelView, height: number, page: number, sand: PersonnelBoard['sand']): PersonnelBoard => ({ id, view, layout: 'desktop', width: 1440, height, page, sand });
const phone = (id: string, view: PersonnelView, height: number, sand: PersonnelBoard['sand']): PersonnelBoard => ({ id, view, layout: 'phone', width: 375, height, page: height, sand });

export const personnelBoards: PersonnelBoard[] = [
    desk('Pers-1-Roster', 'roster', 1720, 1720, 'roster'),
    desk('Pers-2-LOAs', 'loas', 1140, 1200, 'loas'),
    desk('Pers-3-LOA-detail', 'loa-open', 1260, 1200, 'loas'),
    desk('Pers-4-Discharges', 'discharges', 940, 1260, 'discharges'),
    desk('Pers-5-Discharge-detail', 'discharge-open', 1260, 1260, 'discharges'),
    desk('Pers-9-LOAs-no-matches', 'no-matches', 900, 1200, 'loas'),
    desk('Pers-10-LOAs-next-op', 'next-op', 1280, 1200, 'loas'),
    desk('Pers-11-LOAs-next-training', 'next-training', 1280, 1200, 'loas'),
    desk('Pers-12-LOAs-date', 'date', 1280, 1200, 'loas'),
    desk('Pers-13-New-LOA-filled', 'new', 900, 1200, 'loas'),
    desk('Pers-14-New-LOA-late', 'new-late', 900, 1200, 'loas'),
    desk('Pers-15-New-LOA-invalid', 'new-invalid', 900, 1200, 'loas'),
    phone('Mobile-19-Phone-Roster', 'roster', 2960, 'phone-roster'),
    phone('Mobile-20-Phone-LOAs', 'loas', 1260, 'phone-loas'),
    phone('Mobile-32-Phone-Discharges', 'discharge-open', 1440, 'phone-discharges'),
    phone('Mobile-33-Phone-LOA-open', 'loa-open', 1480, 'phone-loas'),
    phone('Mobile-34-Phone-LOAs-next-op', 'next-op', 1240, 'phone-loas'),
    phone('Mobile-35-Phone-LOAs-next-training', 'next-training', 1240, 'phone-loas'),
    phone('Mobile-36-Phone-LOAs-date', 'date', 1000, 'phone-loas'),
    phone('Mobile-37-Phone-New-LOA', 'new', 812, 'phone-loas'),
    phone('Mobile-38-Phone-New-LOA-late', 'new-late', 812, 'phone-loas'),
    { id: 'Mobile-122-Tablet-Roster', view: 'roster', layout: 'tablet', width: 768, height: 1200, page: 1200, sand: 'roster' },
    { id: 'Mobile-123-Tablet-LOAs', view: 'loas', layout: 'tablet', width: 768, height: 1260, page: 1260, sand: 'loas' },
];

export const layoutFor = (width: number): Layout => width < 600 ? 'phone' : width < 1024 ? 'tablet' : 'desktop';

export function personnelBoard(view: PersonnelView, width: number) {
    const layout = layoutFor(width);
    return personnelBoards.find(board => board.view === view && board.layout === layout)
        ?? personnelBoards.find(board => board.view === view && board.layout === 'desktop')!;
}
