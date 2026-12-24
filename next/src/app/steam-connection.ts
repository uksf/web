import type { ApiClient } from '../core/api';
import { connectionFailed, type MessageStore, type Recovery } from './messages';

let starting: AbortController | undefined;

export function startSteamConnection(api: ApiClient, application: boolean, messages: MessageStore, retry: Recovery): void {
    starting?.abort();
    const { signal } = starting = new AbortController();
    void api.request<{ url?: string }>('POST', '/steamconnection/start', {
        returnOrigin: window.location.origin,
        application
    }, { credentials: 'include', signal }).then(body => {
        if (!retry.live()) return;
        if (body?.url) window.location.assign(body.url);
        else connectionFailed(messages, 'Steam', undefined, retry);
    }, (error: unknown) => {
        if (!signal.aborted) connectionFailed(messages, 'Steam', error, retry);
    });
}
