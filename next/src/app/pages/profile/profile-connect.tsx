import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../../../core/api';
import { useCore } from '../../core-context';
import { connectionDone, connectionFailed, useRetry, type Recovery } from '../../messages';
import { startSteamConnection } from '../../steam-connection';
import { settleAccountWrite, writeRefreshesAuth } from '../../query';
import { ConfirmProfileDialog } from './profile-dialog';

export const discordInvite = 'https://discord.uk-sf.co.uk';

const redirects = {
    Steam: { site: 'steamcommunity.com' },
    Discord: { site: 'discord.com', path: '/discordconnection' }
} as const;

const startDiscordConnection = (api: ApiClient) => window.location.assign(`${api.apiUrl}${redirects.Discord.path}`);

export type RedirectService = keyof typeof redirects;

export function ConnectRedirectDialog({ service, retry, onClose }: { service: RedirectService; retry: Recovery; onClose: () => void }) {
    const { api, messages } = useCore();
    const target = redirects[service];
    const confirm = () => {
        if (service === 'Steam') {
            onClose();
            startSteamConnection(api, false, messages, retry);
            return;
        }
        startDiscordConnection(api);
    };
    return <ConfirmProfileDialog icon="open_in_new" title={`Continue to ${service}?`} confirmLabel={`Continue to ${service}`} onClose={onClose} onConfirm={confirm}
        body={`You sign in on ${target.site}, then come back here`} />;
}

export function useConnectionCallback(onDone: () => void) {
    const { api, auth, messages } = useCore();
    const client = useQueryClient();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const [joinPrompt, setJoinPrompt] = useState(false);
    const [reconnecting, setReconnecting] = useState<RedirectService | null>(null);
    const retry = useRetry();
    const handled = useRef(false);
    const steamId = params.get('steamid');
    const discordId = params.get('discordid');
    const code = params.get('validation') ?? '';
    const added = params.get('added') === 'true';
    useEffect(() => {
        if (handled.current || (!steamId && !discordId)) return;
        handled.current = true;
        const service = steamId ? 'Steam' : 'Discord';
        const finish = (after: () => void) => {
            navigate('/profile', { replace: true });
            onDone();
            after();
        };
        const again = retry(() => setReconnecting(service));
        const failed = (error?: unknown) => finish(() => connectionFailed(messages, service, error, again));
        const id = steamId ?? discordId ?? '';
        if (id === 'fail') return failed();
        const path = steamId ? `/steamcode/${encodeURIComponent(id)}` : `/discordcode/${encodeURIComponent(id)}`;
        const accountId = auth.getSnapshot().account?.id;
        api.request('POST', path, { code }).then(async () => {
            await settleAccountWrite(client, 'POST', path, { accountId });
            if (writeRefreshesAuth('POST', path, accountId)) await auth.refresh();
            finish(() => steamId || added ? connectionDone(messages, service) : setJoinPrompt(true));
        }, failed);
    }, [steamId, discordId, code, added, api, auth, client, messages, navigate, onDone, retry]);
    if (reconnecting) return <ConnectRedirectDialog service={reconnecting} retry={retry(() => setReconnecting(reconnecting))} onClose={() => setReconnecting(null)} />;
    if (!joinPrompt) return null;
    return <ConfirmProfileDialog icon="forum" title="Join our Discord server" body="Discord is connected, but we could not add you to our server" confirmLabel="Join Discord" cancelLabel="Close" onClose={() => setJoinPrompt(false)} onConfirm={() => { setJoinPrompt(false); window.open(discordInvite, '_blank', 'noopener'); }} />;
}
