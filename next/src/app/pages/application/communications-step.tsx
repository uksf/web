import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth-context';
import { CrestLoader } from '../../../ui/crest-loader';
import { useCore } from '../../core-context';
import { startSteamConnection } from '../../steam-connection';
import { discordInviteUrl, failure, nextPlatform, type ApplicantAccount, type Platform } from './application-data';
import type { Confirmation } from './application-dialog';
import { Help, StepHead } from './application-parts';
import { TeamspeakConnect } from './teamspeak-connect';

const lead = 'Connect the three platforms we use, so your recruitment officer can reach you';
const heads: Record<Platform, { step: string; next: string; bar: string; title: string }> = {
    teamspeak: { step: 'Step 4 of 5 · TeamSpeak, 1 of 3', next: 'Next: Steam', bar: '63%', title: 'Connect TeamSpeak' },
    steam: { step: 'Step 4 of 5 · Steam, 2 of 3', next: 'Next: Discord', bar: '70%', title: 'Connect Steam' },
    discord: { step: 'Step 4 of 5 · Discord, 3 of 3', next: 'Next: Details', bar: '77%', title: 'Connect Discord' }
};

const connectText = {
    steam: 'You will go to steamcommunity.com to sign in. We can only see your Steam User ID. We can read no more information about your account than this',
    discord: 'You will go to discord.com to sign in. We can only see your Discord User ID. We can read no more information about your account than this. We will automatically add you to our Discord server'
};

export function useConnectReturn(setConfirmation: (value: Confirmation) => void): boolean {
    const { api, messages } = useCore();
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
        if (id === 'fail') { void finish(() => messages.show(`${platform} failed to connect`)); return; }
        const added = params.get('added') === 'true';
        api.request('POST', steamId ? `/steamcode/${id}` : `/discordcode/${id}`, { code: params.get('validation') }).then(() => finish(() => {
            if (steamId || added) messages.show(`${platform} successfully connected`);
            else setConfirmation({ title: 'Discord successfully connected', body: "We were unable to add you to our Discord server. Please join by pressing 'Join Discord'", confirmLabel: 'Join Discord', icon: 'forum', onConfirm: () => window.open(discordInviteUrl, '_blank') });
        }), error => finish(() => messages.show(failure(error, `${platform} failed to connect`))));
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
    const { api, messages } = useCore();
    const auth = useAuth();
    const platform = nextPlatform(account);
    const connect = (target: 'steam' | 'discord') => setConfirmation({
        title: `Connect ${target === 'steam' ? 'Steam' : 'Discord'}`, body: connectText[target], confirmLabel: 'Continue', icon: target === 'steam' ? 'sports_esports' : 'forum',
        onConfirm: () => {
            if (target === 'discord') {
                window.location.assign(`${api.apiUrl}/discordconnection/application?returnOrigin=${encodeURIComponent(window.location.origin)}`);
                return;
            }
            startSteamConnection(api, true, message => messages.show(message));
        }
    });
    const head = pending || !platform ? { step: 'Step 4 of 5', next: 'Next: Steam', bar: '70%', title: 'Communications' } : heads[platform];
    return <div className="fc">
        <StepHead {...head} lead={lead} />
        {pending || !platform ? <section className="pn ldp" aria-busy="true"><CrestLoader /><p className="ldc" role="status" aria-label="Checking your TeamSpeak, Discord and Steam links">Checking your TeamSpeak, Discord and Steam links</p></section>
            : platform === 'teamspeak' ? <TeamspeakConnect account={account} onConnected={() => void auth.refresh()} />
                : <ConnectPlatform platform={platform} onConnect={() => connect(platform)} />}
        <Help />
    </div>;
}
