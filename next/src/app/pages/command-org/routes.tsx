import type { SectionRoutes } from '../../section-routes';
import { MembersPage } from './members-page';
import { RanksPage } from './ranks-page';
import { RolesPage } from './roles-page';
import { TrainingPage } from './training-page';
import { UnitsPage } from './units-page';

export const routes: SectionRoutes = [
    ['/command/members', MembersPage],
    ['/command/units', UnitsPage],
    ['/command/ranks', RanksPage],
    ['/command/roles', RolesPage],
    ['/command/training', TrainingPage]
];
