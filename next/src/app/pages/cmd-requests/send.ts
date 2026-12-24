import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCore } from '../../core-context';
import { isApiError, settleAccountWrite } from '../../query';

export type Call = [method: string, path: string, body: unknown];

const failureText = (reason: unknown) => isApiError(reason) && reason.error ? reason.error : 'The request failed';

export function useSend(onDone: () => void) {
    const { api, messages } = useCore();
    const client = useQueryClient();
    const [pending, setPending] = useState(false);
    const send = async (calls: Call[]): Promise<number[]> => {
        setPending(true);
        const results = await Promise.allSettled(calls.map(async ([method, path, body]) => {
            const result = await api.request(method, path, body);
            await settleAccountWrite(client, method, path);
            return result;
        }));
        setPending(false);
        const failed = results.flatMap((result, index) => result.status === 'rejected' ? [index] : []);
        if (!failed.length) {
            onDone();
            return failed;
        }
        const errors = [...new Set(results.flatMap(result => result.status === 'rejected' ? [failureText(result.reason)] : []))];
        messages.failed(errors.join('. '));
        return failed;
    };
    return { pending, send };
}
