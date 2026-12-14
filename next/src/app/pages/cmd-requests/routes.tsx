import type { SectionRoutes } from '../../section-routes';
import { HistoryPage } from './history-page';
import { RequestsPage } from './requests-page';

export const routes: SectionRoutes = [['/command/requests', RequestsPage], ['/command/requests/history', HistoryPage]];
