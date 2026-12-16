import type { ApiClient } from '../core/api';
import { isApiError } from './query';

export function startSteamConnection(api: ApiClient, application: boolean, showError: (message: string) => void): void {
    void api.request<{ url?: string }>('POST', '/steamconnection/start', {
        returnOrigin: window.location.origin,
        application
    }, { credentials: 'include' }).then(body => {
        if (body?.url) window.location.assign(body.url);
        else showError('Steam failed to connect');
    }, error => showError(isApiError(error) && error.error ? error.error : 'Steam failed to connect'));
}
