import type { ReactNode } from 'react';
import type { ApiError } from '../../../core/api';
import type { SkeletonShape } from '../../skeleton';
import { loadFailed } from '../../query';
import { PageFailed, PageLoading, PageNotFound } from '../../states';

type Query = { data?: unknown; isPending: boolean; isError: boolean; error: ApiError | null; refetch: () => unknown };

export function queryState(queries: Query[], failed: string, notFound?: { title: string; detail: string; back?: { label: string; to: string } }, shape: SkeletonShape = 'list'): ReactNode {
    const broken = queries.find(loadFailed);
    if (broken) {
        if (notFound && broken.error?.statusCode === 404) return <PageNotFound {...notFound} />;
        return <PageFailed title={failed} detail={broken.error?.statusCode ? broken.error.error : undefined} onRetry={() => Promise.all(queries.filter(query => query.isError).map(query => query.refetch()))} />;
    }
    if (queries.some(query => query.isPending)) return <PageLoading shape={shape} />;
    return null;
}
