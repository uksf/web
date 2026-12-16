export function QueryNotice({ name, pending, error, retry }: { name: string; pending: boolean; error: boolean; retry: () => void }) {
    if (pending) return <div role="status">Loading {name}…</div>;
    if (error) return <div role="alert">Could not load {name}. <button type="button" className="btn q sm" onClick={retry}>Retry {name}</button></div>;
    return null;
}
