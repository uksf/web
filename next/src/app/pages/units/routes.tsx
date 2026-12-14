import type { SectionRoutes } from '../../section-routes';
import { AuxiliaryOrbat, CombatOrbat, SecondaryOrbat } from './orbat-page';
import { UnitPage } from './unit-page';

export const routes: SectionRoutes = [['/units/orbat', CombatOrbat], ['/units/secondary', SecondaryOrbat], ['/units/auxiliary', AuxiliaryOrbat], ['/units/:id', UnitPage]];
