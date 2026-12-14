import type { SectionRoutes } from '../../section-routes';
import { AboutPage } from './about-page';
import { AreasPage } from './areas-page';
import { BoardPage } from './board-page';
import { BoardsPage } from './boards-page';
import { DocsPage } from './docs-page';

export const routes: SectionRoutes = [
    ['/information', AreasPage],
    ['/information/about', AboutPage],
    ['/information/boards', BoardsPage],
    ['/information/boards/:boardId', BoardPage],
    ['/information/docs', DocsPage],
];
