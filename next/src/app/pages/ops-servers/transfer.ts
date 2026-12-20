import { isApiError } from '../../query';
import { useCore } from '../../core-context';

export function useTransfer() {
    const { api } = useCore();
    return {
        upload: <T>(path: string, form: FormData): Promise<T> => api.request<T>('POST', path, form),
        blob: (path: string): Promise<Blob> => api.requestBlob('GET', path)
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
