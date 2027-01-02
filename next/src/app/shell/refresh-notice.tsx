import { useCallback, useSyncExternalStore } from 'react';
import { notifyManager, useQueryClient, type Query } from '@tanstack/react-query';
import { RetryButton } from '../../ui/retry-button';
import { loadFailed } from '../query';
import './refresh-notice.css';

const ownMessage = /^(\/notifications|\/gameservers\/lifecycle|\/boards\/[^/]+)$/;

function showsOldData(query: Query): boolean {
    const { data, status, error } = query.state;
    return status === 'error' && query.isActive() && !ownMessage.test(String(query.queryKey[1])) && !loadFailed({ data, isError: true, error });
}

export function RefreshNotice() {
    const client = useQueryClient();
    const subscribe = useCallback((changed: () => void) => client.getQueryCache().subscribe(notifyManager.batchCalls(changed)), [client]);
    const snapshot = () => client.getQueryCache().getAll().some(showsOldData);
    const shown = useSyncExternalStore(subscribe, snapshot, snapshot);
    if (!shown) return null;
    return <div className="app-stale" role="status"><i className="mi" aria-hidden="true">sync_problem</i><span>This page did not refresh. It may be out of date</span>
        <RetryButton className="app-bt s" onRetry={() => client.refetchQueries({ type: 'active', predicate: showsOldData })}>Try again</RetryButton></div>;
}
