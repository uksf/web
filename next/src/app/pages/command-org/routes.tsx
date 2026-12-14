import type { SectionRoutes } from '../../section-routes';
import { RanksPage } from './ranks-page';
import { RolesPage } from './roles-page';
import { TrainingPage } from './training-page';

export const routes: SectionRoutes = [
    ['/command/ranks', RanksPage],
    ['/command/roles', RolesPage],
    ['/command/training', TrainingPage]
];
