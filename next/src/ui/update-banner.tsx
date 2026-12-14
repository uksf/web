export function UpdateBanner({ compact = false }: { compact?: boolean }) {
    if (compact) return <span className="qb p sm" style={{ height: 30, padding: '0 10px', marginRight: 4, fontSize: 12 }}><i className="qmi" style={{ fontSize: 15 }}>system_update</i>New version</span>;
    return <span className="qb p sm" style={{ marginRight: 6 }}><i className="qmi" style={{ fontSize: 16 }}>system_update</i>New version</span>;
}
