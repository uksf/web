import { useState } from 'react';
import { useCore } from '../../core-context';
import { isApiError } from '../../query';

export type Call = [method: string, path: string, body: unknown];

export function useSend(onDone: () => void) {
    const { api, messages } = useCore();
    const [pending, setPending] = useState(false);
    const send = async (calls: Call[]) => {
        setPending(true);
        const results = await Promise.allSettled(calls.map(([method, path, body]) => api.request(method, path, body)));
        setPending(false);
        const failed = results.find(result => result.status === 'rejected');
        onDone();
        if (failed) messages.show(isApiError(failed.reason) && failed.reason.error ? failed.reason.error : 'The request failed');
    };
    return { pending, send };
}
