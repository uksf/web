import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ApiError } from '../core/api';
import { CrestLoader } from '../ui/crest-loader';
import { RetryButton } from '../ui/retry-button';
import { loadFailed } from './query';
import { Skeleton, SkeletonOf, type SkeletonShape } from './skeleton';
import './states.css';
import './skeleton.css';

export function PageLoading({ label = 'Loading', shape = 'list' }: { label?: string; shape?: SkeletonShape }) {
    return <SkeletonOf shape={shape} label={label} />;
}

export function PageChecking({ label }: { label: string }) {
    return <section className="app-state loading" aria-busy="true" data-state="loading"><CrestLoader className="app-crest" /><p role="status" aria-label={label}>{label}</p></section>;
}

export function PageFailed({ title, detail = 'Your connection or the API did not answer', onRetry }: { title: string; detail?: string; onRetry?: () => unknown }) {
    return <section className="app-state failed" role="alert" data-state="failed">
        <i className="mi">cloud_off</i><b>{title}</b><span data-feedback-secret>{detail}</span>
        <div className="r">
            <button type="button" className="app-bt s" onClick={() => window.location.reload()}>Reload the page</button>
            {onRetry ? <RetryButton className="app-bt p" onRetry={onRetry}>Try again</RetryButton> : null}
        </div>
    </section>;
}

export function PageNotFound({ title, detail, back }: { title: string; detail: string; back?: { label: string; to: string } }) {
    const link = back ? <div className="r"><Link className="app-bt b" to={back.to}><i className="mi">arrow_back</i>{back.label}</Link></div> : null;
    return <section className="app-state missing" data-state="not-found"><i className="mi">search_off</i><b>{title}</b><span>{detail}</span>{link}</section>;
}

type QueryLike<T> = { data: T | undefined; isPending: boolean; isError: boolean; error: ApiError | null; refetch: () => unknown };

export function QueryView<T>({ query, failed, notFound, shape, sample, children }: { shape?: SkeletonShape; sample?: T; query: QueryLike<T>; failed: string; notFound?: { title: string; detail: string; back?: { label: string; to: string } }; children: (data: T) => ReactNode }) {
    if (query.isPending) return sample === undefined ? <PageLoading shape={shape} /> : <Skeleton>{children(sample)}</Skeleton>;
    if (loadFailed(query)) {
        if (notFound && query.error?.statusCode === 404) return <PageNotFound {...notFound} />;
        return <PageFailed title={failed} detail={query.error?.statusCode ? query.error.error : undefined} onRetry={() => query.refetch()} />;
    }
    return <>{children(query.data as T)}</>;
}
