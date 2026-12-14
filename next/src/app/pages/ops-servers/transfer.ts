import type { ApiError } from '../../../core/api';
import { isApiError } from '../../query';
import { useCore } from '../../core-context';

async function failure(response: Response): Promise<ApiError> {
    const text = await response.text();
    try {
        const data: unknown = JSON.parse(text);
        if (isApiError(data)) return data;
    } catch {
        return { error: text || response.statusText || 'Unknown error', statusCode: response.status, detailCode: 0, validation: { reports: [] } };
    }
    return { error: response.statusText || 'Unknown error', statusCode: response.status, detailCode: 0, validation: { reports: [] } };
}

export function useTransfer() {
    const { api, session } = useCore();
    const send = async (method: string, path: string, body?: FormData): Promise<Response> => {
        const token = session.token;
        let response: Response;
        try {
            response = await fetch(`${api.apiUrl}${path}`, { method, body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
        } catch {
            throw { error: 'Network error - unable to reach the server', statusCode: 0, detailCode: 0, validation: { reports: [] } } satisfies ApiError;
        }
        if (!response.ok) throw await failure(response);
        return response;
    };
    return {
        upload: async <T>(path: string, form: FormData): Promise<T> => {
            const response = await send('POST', path, form);
            const text = await response.text();
            return JSON.parse(text || 'null');
        },
        blob: async (path: string): Promise<Blob> => (await send('GET', path)).blob()
    };
}

export function saveBlob(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
}

export const errorText = (error: unknown, fallback: string) => isApiError(error) && error.error ? error.error : fallback;
