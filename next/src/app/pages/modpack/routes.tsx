import type { SectionRoutes } from '../../section-routes';
import { DevBuildsPage, RcBuildsPage } from './builds-page';
import { GuidePage } from './guide-page';
import { ReleasesPage } from './releases-page';
import { WorkshopPage } from './workshop-page';

export const routes: SectionRoutes = [
    ['/modpack/guide', GuidePage],
    ['/modpack/releases', ReleasesPage],
    ['/modpack/builds-dev', DevBuildsPage],
    ['/modpack/builds-rc', RcBuildsPage],
    ['/modpack/workshop', WorkshopPage]
];
