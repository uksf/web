import type { ApiClient } from '../core/api';
import { connectionFailed, type MessageStore } from './messages';
import { isApiError } from './query';

export function startSteamConnection(api: ApiClient, application: boolean, messages: MessageStore): void {
    const failed = (reason?: string) => connectionFailed(messages, 'Steam', reason, () => startSteamConnection(api, application, messages));
    void api.request<{ url?: string }>('POST', '/steamconnection/start', {
        returnOrigin: window.location.origin,
        application
    }, { credentials: 'include' }).then(body => {
        if (body?.url) window.location.assign(body.url);
        else failed();
    }, error => failed(isApiError(error) ? error.error : undefined));
}
