import { useMemo } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthState } from '../core/auth-context';
import { routeRedirect } from '../core/routes';

export function Guard() {
    const location = useLocation();
    const { permissions } = useAuthState();
    const url = location.pathname + location.search;
    const target = useMemo(() => routeRedirect(url, permissions, window.localStorage), [permissions, location.key, url]);
    if (target && target !== location.pathname) return <Navigate to={target} replace />;
    return <Outlet />;
}
