import { useEffect, useRef, useState } from 'react';
import { useCore } from '../../core-context';
import type { ApiClient } from '../../../core/api';

export function useCheck<T>(value: string, active: boolean, request: (api: ApiClient, value: string) => Promise<T>): T | null {
    const { api } = useCore();
    const [result, setResult] = useState<{ value: string; found: T } | null>(null);
    const latest = useRef(request);
    latest.current = request;
    useEffect(() => {
        const trimmed = value.trim();
        if (!active || !trimmed) return;
        let live = true;
        const timer = setTimeout(() => {
            latest.current(api, trimmed).then(found => { if (live) setResult({ value: trimmed, found }); }, () => undefined);
        }, 200);
        return () => { live = false; clearTimeout(timer); };
    }, [api, value, active]);
    if (!active || !result || result.value !== value.trim()) return null;
    return result.found;
}
