import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCore } from '../../core-context';
import { isApiError } from '../../query';
import type { ApiClient } from '../../../core/api';

type Check<T> = { status: 'idle' | 'pending' } | { status: 'error'; reason: string } | { status: 'success'; value: T };

export function useCheck<T>(value: string, active: boolean, request: (api: ApiClient, value: string) => Promise<T>): Check<T> {
    const { api } = useCore();
    const [result, setResult] = useState<{ version: number; check: Check<T> } | null>(null);
    const latest = useRef(request);
    const key = `${active}:${value.trim()}`;
    const current = useRef({ key, version: 0 });
    if (current.current.key !== key) current.current = { key, version: current.current.version + 1 };
    const version = current.current.version;
    latest.current = request;
    useEffect(() => {
        const trimmed = value.trim();
        if (!active || !trimmed) return;
        let live = true;
        const timer = setTimeout(() => {
            latest.current(api, trimmed).then(
                found => { if (live) setResult({ version, check: { status: 'success', value: found } }); },
                error => { if (live) setResult({ version, check: { status: 'error', reason: isApiError(error) ? error.error : 'Request failed' } }); }
            );
        }, 200);
        return () => { live = false; clearTimeout(timer); };
    }, [api, value, active, version]);
    if (!active || !value.trim()) return { status: 'idle' };
    return result?.version === version ? result.check : { status: 'pending' };
}

export function checkFailure<T>(check: Check<T>): ReactNode {
    return check.status === 'error' ? <span>Could not check uniqueness: <span data-feedback-secret>{check.reason || 'Request failed'}</span>. Change the value to retry.</span> : null;
}

export function checkReady<T>(check: Check<T>): boolean {
    return check.status === 'idle' || check.status === 'success';
}
