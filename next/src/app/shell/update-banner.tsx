import { useEffect, useRef, useState } from 'react';
import { useCore } from '../core-context';
import { useHub } from '../hubs';

export function isNewer(next: unknown, current: number): boolean {
    const value = Number.parseInt(String(next), 10);
    return current > 0 && Number.isFinite(value) && value > current;
}

export function useNewVersion(): boolean {
    const { api } = useCore();
    const version = useRef(0);
    const [newVersion, setNewVersion] = useState(false);
    const check = () => {
        api.request<string | number>('GET', '/version').then(value => {
            if (isNewer(value, version.current)) setNewVersion(true);
            const parsed = Number.parseInt(String(value), 10);
            if (Number.isFinite(parsed)) version.current = parsed;
        }, () => undefined);
    };
    useEffect(check, []);
    useHub('utility', { ReceiveFrontendUpdate: next => { if (isNewer(next, version.current)) setNewVersion(true); } }, check);
    return newVersion;
}

export function UpdateBanner({ compact }: { compact: boolean }) {
    const newVersion = useNewVersion();
    if (!newVersion) return null;
    return <button type="button" aria-label="New version" className={compact ? 'qb p sm app-update compact' : 'qb p sm app-update'} title="Click to update to latest version" onClick={() => window.location.reload()}><i className="qmi">system_update</i>{compact ? null : 'New version'}</button>;
}
