import type { SectionRoutes } from '../../section-routes';
import { DischargesPage } from './discharges-page';
import { LoasPage } from './loas-page';
import { RosterPage } from './roster-page';

export const routes: SectionRoutes = [
    ['/personnel/loas', LoasPage],
    ['/personnel/discharges', DischargesPage],
    ['/personnel/discharges/:filter', DischargesPage],
    ['/personnel/roster', RosterPage]
];
