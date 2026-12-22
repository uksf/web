import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useCore } from '../../core-context';
import { startSteamConnection } from '../../steam-connection';
import { isApiError, settleAccountWrite, writeRefreshesAuth } from '../../query';
import { ConfirmProfileDialog } from './profile-dialog';

export const discordInvite = 'https://discord.uk-sf.co.uk';

const redirects = {
    Steam: { icon: 'sports_esports', site: 'steamcommunity.com', extra: '' },
    Discord: { icon: 'forum', site: 'discord.com', path: '/discordconnection', extra: ' We will automatically add you to our Discord server' }
} as const;

export type RedirectService = keyof typeof redirects;

export function ConnectRedirectDialog({ service, onClose }: { service: RedirectService; onClose: () => void }) {
    const { api, messages } = useCore();
    const target = redirects[service];
    const confirm = () => {
        if (service === 'Steam') {
            onClose();
            startSteamConnection(api, false, message => messages.show(message));
            return;
        }
        window.location.assign(`${api.apiUrl}${redirects.Discord.path}`);
    };
    return <ConfirmProfileDialog icon={target.icon} title={`Connect ${service}`} confirmLabel="Continue" onClose={onClose} onConfirm={confirm}
        body={<>{"By pressing 'Continue' you will be redirected to "}<b>{target.site}</b>{` where you will be asked to log in. We can only see your ${service} User ID. We can read no more information about your account than this.${target.extra}`}</>} />;
}

export function useConnectionCallback(onDone: () => void) {
    const { api, auth, messages } = useCore();
    const client = useQueryClient();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const [joinPrompt, setJoinPrompt] = useState(false);
    const handled = useRef(false);
    const steamId = params.get('steamid');
    const discordId = params.get('discordid');
    const code = params.get('validation') ?? '';
    const added = params.get('added') === 'true';
    useEffect(() => {
        if (handled.current || (!steamId && !discordId)) return;
        handled.current = true;
        const finish = (message: string | null) => {
            navigate('/profile', { replace: true });
            onDone();
            if (message) messages.show(message);
            else setJoinPrompt(true);
        };
        const failed = (error: unknown) => finish(isApiError(error) ? error.error : 'Connection failed');
        const service = steamId ? 'Steam' : 'Discord';
        const id = steamId ?? discordId ?? '';
        if (id === 'fail') return finish(`${service} failed to connect`);
        const path = steamId ? `/steamcode/${encodeURIComponent(id)}` : `/discordcode/${encodeURIComponent(id)}`;
        const accountId = auth.getSnapshot().account?.id;
        api.request('POST', path, { code }).then(async () => {
            await settleAccountWrite(client, 'POST', path, { accountId });
            if (writeRefreshesAuth('POST', path, accountId)) await auth.refresh();
            finish(steamId ? 'Steam successfully connected' : added ? 'Discord successfully connected' : null);
        }, failed);
    }, [steamId, discordId, code, added, api, auth, client, messages, navigate, onDone]);
    if (!joinPrompt) return null;
    return <ConfirmProfileDialog icon="forum" title="Discord successfully connected" body="We were unable to add you to our Discord server. Please join by pressing 'Join Discord'" confirmLabel="Join Discord" onClose={() => setJoinPrompt(false)} onConfirm={() => { setJoinPrompt(false); window.open(discordInvite, '_blank', 'noopener'); }} />;
}
