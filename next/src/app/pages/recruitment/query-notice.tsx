import { SkeletonOf } from '../../skeleton';
import { RetryButton } from '../../../ui/retry-button';
export function QueryNotice({ name, pending, error, retry }: { name: string; pending: boolean; error: boolean; retry: () => unknown }) {
    if (pending) return <SkeletonOf shape="lines" label={`Loading ${name}`} />;
    if (error) return <div role="alert">Could not load {name} <RetryButton className="btn q sm" onRetry={retry}>Retry {name}</RetryButton></div>;
    return null;
}
