export function EmptyState({ kind, title, detail }: { kind: 'none' | 'filter' | 'unavailable'; title: string; detail: string }) {
    const icon = kind === 'none' ? 'inbox' : kind === 'filter' ? 'filter_alt_off' : 'cloud_off';
    return (
        <div className="ui-empty">
            <i>{icon}</i>
            <b>{title}</b>
            <span>{detail}</span>
        </div>
    );
}
