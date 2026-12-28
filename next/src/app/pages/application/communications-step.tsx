import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth-context';
import { PageLoading } from '../../states';
import { useCore } from '../../core-context';
import { connectionDone, connectionFailed, useRetry } from '../../messages';
import { startSteamConnection } from '../../steam-connection';
import { discordInviteUrl, nextPlatform, type ApplicantAccount, type Platform } from './application-data';
import type { Confirmation } from './application-dialog';
import { Help, StepHead } from './application-parts';
import { TeamspeakConnect } from './teamspeak-connect';

const lead = 'Connect the three platforms we use, so your recruitment officer can reach you';
const heads: Record<Platform, { step: string; next: string; bar: string; title: string }> = {
    teamspeak: { step: 'Step 4 of 5 · TeamSpeak, 1 of 3', next: 'Next: Steam', bar: '63%', title: 'Connect TeamSpeak' },
    steam: { step: 'Step 4 of 5 · Steam, 2 of 3', next: 'Next: Discord', bar: '70%', title: 'Connect Steam' },
    discord: { step: 'Step 4 of 5 · Discord, 3 of 3', next: 'Next: Details', bar: '77%', title: 'Connect Discord' }
};

const connectSites = { steam: ['Steam', 'steamcommunity.com'], discord: ['Discord', 'discord.com'] } as const;

function useConnect(setConfirmation: (value: Confirmation) => void): (target: 'steam' | 'discord') => void {
    const { api, messages } = useCore();
    const retry = useRetry();
    const connect = (target: 'steam' | 'discord') => {
        const [service, site] = connectSites[target];
        setConfirmation({
            title: `Continue to ${service}?`, body: `You sign in on ${site}, then come back here`, confirmLabel: `Continue to ${service}`, icon: 'open_in_new',
            onConfirm: () => target === 'steam' ? startSteamConnection(api, true, messages, retry(() => connect('steam')))
                : window.location.assign(`${api.apiUrl}/discordconnection/application?returnOrigin=${encodeURIComponent(window.location.origin)}`)
        });
    };
    return connect;
}

export function useConnectReturn(setConfirmation: (value: Confirmation) => void): boolean {
    const { api, messages } = useCore();
    const connect = useConnect(setConfirmation);
    const retry = useRetry();
    const auth = useAuth();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const steamId = params.get('steamid');
    const discordId = params.get('discordid');
    const [pending, setPending] = useState(!!steamId || !!discordId);
    const started = useRef(false);
    useEffect(() => {
        if (started.current || (!steamId && !discordId)) return;
        started.current = true;
        const platform = steamId ? 'Steam' : 'Discord';
        const id = steamId ?? discordId ?? '';
        const finish = (after: () => void) => auth.refresh().finally(() => { navigate('/application', { replace: true }); setPending(false); after(); });
        const again = retry(() => connect(steamId ? 'steam' : 'discord'));
        const failed = (error?: unknown) => finish(() => connectionFailed(messages, platform, error, again));
        if (id === 'fail') { void failed(); return; }
        const added = params.get('added') === 'true';
        api.request('POST', steamId ? `/steamcode/${id}` : `/discordcode/${id}`, { code: params.get('validation') }).then(() => finish(() => {
            if (steamId || added) connectionDone(messages, platform);
            else setConfirmation({ title: 'Join our Discord server', body: 'Discord is connected, but we could not add you to our server', confirmLabel: 'Join Discord', cancelLabel: 'Close', icon: 'forum', onConfirm: () => window.open(discordInviteUrl, '_blank') });
        }), failed);
    }, []);
    return pending;
}

function ConnectPlatform({ platform, onConnect }: { platform: 'steam' | 'discord'; onConnect: () => void }) {
    const name = platform === 'steam' ? 'Steam' : 'Discord';
    return <section className="pn frm">
        <div className="tx"><p>{`We store only your ${name} ID, so our recruitment staff can contact you`}</p><p>{`Press Connect ${name} and sign in to ${name}. You come back to this page when you are done`}</p></div>
        <div><button className="btn" type="button" onClick={onConnect}><i className="mi">{platform === 'discord' ? 'forum' : 'sports_esports'}</i>{`Connect ${name}`}</button></div>
    </section>;
}

export function CommunicationsStep({ account, pending, setConfirmation }: { account: ApplicantAccount; pending: boolean; setConfirmation: (value: Confirmation) => void }) {
    const connect = useConnect(setConfirmation);
    const auth = useAuth();
    const platform = nextPlatform(account);
    const head = pending || !platform ? { step: 'Step 4 of 5', next: 'Next: Steam', bar: '70%', title: 'Communications' } : heads[platform];
    return <div className="fc">
        <StepHead {...head} lead={lead} />
        {pending || !platform ? <PageLoading panel label="Checking your TeamSpeak, Discord and Steam links" />
            : platform === 'teamspeak' ? <TeamspeakConnect account={account} onConnected={() => void auth.refresh()} />
                : <ConnectPlatform platform={platform} onConnect={() => connect(platform)} />}
        <Help />
    </div>;
}
