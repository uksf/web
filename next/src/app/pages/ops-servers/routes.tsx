import type { SectionRoutes } from '../../section-routes';
import { NpcsPage } from './npcs-page';
import { ServersPage } from './servers-page';

export const routes: SectionRoutes = [['/operations/servers', ServersPage], ['/operations/npcs', NpcsPage]];
