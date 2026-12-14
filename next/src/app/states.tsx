import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ApiError } from '../core/api';
import './states.css';

export function PageLoading({ label = 'Loading' }: { label?: string }) {
    return <section className="app-state" aria-busy="true" aria-live="polite" data-state="loading"><i className="app-spin" role="status" aria-label={label} /><b>{label}</b></section>;
}

export function PageFailed({ title, detail = 'Your connection or the API did not answer', onRetry }: { title: string; detail?: string; onRetry?: () => void }) {
    return <section className="app-state failed" role="alert" data-state="failed"><i className="mi">cloud_off</i><b>{title}</b><span>{detail}</span><div className="r"><button type="button" className="app-bt s" onClick={() => window.location.reload()}>Reload the page</button>{onRetry ? <button type="button" className="app-bt p" onClick={onRetry}>Try again</button> : null}</div></section>;
}

export function PageNotFound({ title, detail, back }: { title: string; detail: string; back?: { label: string; to: string } }) {
    return <section className="app-state missing" data-state="not-found"><i className="mi">search_off</i><b>{title}</b><span>{detail}</span>{back ? <div className="r"><Link className="app-bt b" to={back.to}><i className="mi">arrow_back</i>{back.label}</Link></div> : null}</section>;
}

export function NotConnected({ section, path }: { section: string; path: string }) {
    return <section className="app-state pending" data-state="not-connected"><i className="mi">power_off</i><b>{`${section} is not yet connected`}</b><span>{`This page (${path}) has not been moved to the new site yet`}</span></section>;
}

type QueryLike<T> = { data: T | undefined; isPending: boolean; isError: boolean; error: ApiError | null; refetch: () => unknown };

export function QueryView<T>({ query, failed, notFound, children }: { query: QueryLike<T>; failed: string; notFound?: { title: string; detail: string; back?: { label: string; to: string } }; children: (data: T) => ReactNode }) {
    if (query.isPending) return <PageLoading />;
    if (query.isError) {
        if (notFound && query.error?.statusCode === 404) return <PageNotFound {...notFound} />;
        return <PageFailed title={failed} detail={query.error?.statusCode ? query.error.error : undefined} onRetry={() => void query.refetch()} />;
    }
    return <>{children(query.data as T)}</>;
}
