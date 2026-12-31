import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { Guard } from './guard';
import { Shell } from './shell/shell';
import { PageFailed, PageLoading } from './states';
import { redirects } from './route-paths';
import { sectionRoutes } from './section-routes';

const to = (target: string) => <Navigate to={target} replace />;

const StatesHarness = import.meta.env.DEV ? lazy(() => import('../boards/states-harness')) : null;

function RouteFailed() {
    return <main className="app-main"><PageFailed title="This page failed to load" /></main>;
}

function lazyElement(node: ReactNode) {
    return <Suspense fallback={<PageLoading shape="page" />}>{node}</Suspense>;
}

export function appRoutes(): RouteObject[] {
    const guarded: RouteObject[] = [
        ...sectionRoutes.map(([path, Page]) => ({ path, element: <Page /> })),
        ...redirects.map(([path, target]) => ({ path, element: to(target) })),
        { path: '*', element: to('/home') }
    ];
    return [
        { element: <Shell />, errorElement: <RouteFailed />, children: [...(StatesHarness ? [{ path: '/__states', element: lazyElement(<StatesHarness />) }] : []), { element: <Guard />, children: guarded }] }
    ];
}
