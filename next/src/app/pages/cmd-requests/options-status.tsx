import type { ApiError } from '../../../core/api';

type Check = { name: string; query: { isFetching: boolean; isError: boolean; isSuccess: boolean; error: ApiError | null; refetch: () => unknown } };

export const optionsLoading = (checks: Check[]) => checks.some(({ query }) => query.isFetching);

export const optionsReady = (checks: Check[]) => checks.every(({ query }) => query.isSuccess && !query.isFetching);

export function OptionsStatus({ checks }: { checks: Check[] }) {
    return <>{checks.map(({ name, query }) => query.isFetching
        ? <span className="sr" role="status" key={name}>Loading {name.toLowerCase()}</span>
        : query.isError ? <div role="alert" key={name}>{name} did not load: <span data-feedback-secret>{query.error?.error || 'Request failed'}</span> <button type="button" className="gb" onClick={() => void query.refetch()}>Retry {name}</button></div> : null)}</>;
}
