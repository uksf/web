import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, useLocation, type RouteObject } from 'react-router-dom';
import { Guard } from './guard';
import { Shell } from './shell/shell';
import { NotConnected, PageFailed, PageLoading } from './states';
import { pages, redirects, type Section } from './route-paths';
import { sectionRoutes } from './section-routes';

export function SectionPlaceholder({ section }: { section: Section }) {
    const { pathname } = useLocation();
    return <><h1 className="app-page-title">{section}</h1><NotConnected section={section} path={pathname} /></>;
}

const placeholder = (section: Section) => <SectionPlaceholder section={section} />;
const to = (target: string) => <Navigate to={target} replace />;


const StatesHarness = import.meta.env.DEV ? lazy(() => import('../boards/states-harness')) : null;

function RouteFailed() {
    return <main className="app-main"><PageFailed title="This page failed to load" /></main>;
}

function lazyElement(node: ReactNode) {
    return <Suspense fallback={<PageLoading />}>{node}</Suspense>;
}

export function appRoutes(): RouteObject[] {
    const guarded: RouteObject[] = [
        ...sectionRoutes.map(([path, Page]) => ({ path, element: <Page /> })),
        ...pages.filter(([path]) => !sectionRoutes.some(([working]) => working === path)).map(([path, section]) => ({ path, element: placeholder(section) })),
        ...redirects.map(([path, target]) => ({ path, element: to(target) })),
        { path: '*', element: to('/home') }
    ];
    return [
        { element: <Shell />, errorElement: <RouteFailed />, children: [...(StatesHarness ? [{ path: '/__states', element: lazyElement(<StatesHarness />) }] : []), { element: <Guard />, children: guarded }] }
    ];
}
