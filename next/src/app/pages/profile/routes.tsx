import type { SectionRoutes } from '../../section-routes';
import { ProfilePage } from './profile-page';

export const routes: SectionRoutes = [['/profile', ProfilePage], ['/profile/:id', ProfilePage]];
