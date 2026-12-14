import type { SectionRoutes } from '../../section-routes';
import { ApplicationPage } from './application-page';
import { RecruitmentPage } from './recruitment-page';

export const routes: SectionRoutes = [['/recruitment', RecruitmentPage], ['/recruitment/:id', ApplicationPage]];
