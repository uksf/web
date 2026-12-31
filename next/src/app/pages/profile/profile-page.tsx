import { useCallback, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth, useAuthState } from '../../../core/auth-context';
import { useApiQuery } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { QueryView } from '../../states';
import { NameDialog, PasswordDialog } from './profile-account-dialogs';
import { ProfileBand } from './profile-band';
import { useRetry } from '../../messages';
import { ConnectRedirectDialog, useConnectionCallback } from './profile-connect';
import { membership, sampleAccount, type DischargeCollection, type ProfileAccount } from './profile-data';
import { CurrentPosting, RankCard, ServiceHistory } from './profile-service';
import { TrainingCard } from './profile-training';
import { DeploymentsCard } from './profile-deployments';
import { ConnectionsCard, DetailsCard, LeaveCard, SettingsCard, type Service, type Viewer } from './profile-side';
import { SignInCard } from './profile-signin';
import { TeamspeakDialog } from './profile-teamspeak';
import './profile.css';
import './profile-cards.css';
import './profile-dialogs.css';

type Dialog = 'name' | 'password' | Service | null;

function Profile({ account, viewer, refresh }: { account: ProfileAccount; viewer: Viewer; refresh: () => void }) {
    const phone = usePhone();
    const [dialog, setDialog] = useState<Dialog>(null);
    const close = () => setDialog(null);
    const retry = useRetry();
    const now = new Date();
    const state = account.membershipState;
    const member = state === membership.member;
    const serving = member || state === membership.discharged;
    const detailed = viewer.mine || viewer.permissions.includes('NCO');
    const discharges = useApiQuery<DischargeCollection[]>(state === membership.discharged && viewer.permissions.includes('DISCHARGES') ? '/discharges' : null);
    const settings = viewer.mine || viewer.permissions.includes('ADMIN');
    const mine = viewer.mine;
    const privateRecord = member && (mine || viewer.permissions.includes('COMMAND'));
    const service = serving ? <>{member ? <><CurrentPosting account={account} now={now} /><RankCard account={account} detailed={detailed} now={now} />{privateRecord ? <><TrainingCard accountId={account.id} /><DeploymentsCard accountId={account.id} mine={mine} /></> : null}</> : null}<ServiceHistory account={account} detailed={detailed} /></> : null;
    const personal = mine ? <><ConnectionsCard account={account} onConnect={setDialog} />{serving && settings ? <SettingsCard account={account} viewer={viewer} /> : null}<SignInCard onChangePassword={() => setDialog('password')} /></> : null;
    const details = <DetailsCard account={account} viewer={viewer} onChangeName={() => setDialog('name')} />;
    const leave = member && viewer.permissions.includes('MEMBER') ? <LeaveCard account={account} viewer={viewer} /> : null;
    const adminSettings = !mine && settings && serving ? <SettingsCard account={account} viewer={viewer} /> : null;
    const main = serving ? service : personal;
    const side = <>{details}{leave}{serving ? personal : null}{adminSettings}</>;
    return <div className={phone ? 'app-prof phone' : 'app-prof'} data-testid="profile">
        <ProfileBand account={account} phone={phone} discharges={discharges.data?.find(item => item.accountId === account.id)} />
        {phone ? <div className="col">{side}{main}</div> : <div className="cols"><div className="col">{main}</div><div className="col">{side}</div></div>}
        {dialog === 'name' ? <NameDialog account={account} onClose={close} /> : null}
        {dialog === 'password' ? <PasswordDialog onClose={close} /> : null}
        {dialog === 'Steam' || dialog === 'Discord' ? <ConnectRedirectDialog service={dialog} retry={retry(() => setDialog(dialog))} onClose={close} /> : null}
        {dialog === 'TeamSpeak' ? <TeamspeakDialog accountId={account.id} identities={account.teamspeakIdentities ?? []} onClose={close} /> : null}
    </div>;
}

const notFound = { title: 'This profile does not exist', detail: 'The member may have been removed, or the link is wrong', back: { label: 'Back to your profile', to: '/profile' } };

export function ProfilePage() {
    const { id } = useParams();
    const auth = useAuth();
    const { permissions, account: currentAccount } = useAuthState();
    const query = useApiQuery<ProfileAccount>(id ? `/accounts/${encodeURIComponent(id)}` : '/accounts', { staleTime: 0 });
    const mine = !id || id === currentAccount?.id;
    const refresh = useCallback(() => {
        void query.refetch();
        if (mine) void auth.refresh();
    }, [query, mine, auth]);
    const prompt = useConnectionCallback(refresh);
    return <>
        <QueryView query={query} failed="The profile did not load" sample={sampleAccount} notFound={notFound}>{account => <Profile account={account} viewer={{ mine, permissions }} refresh={refresh} />}</QueryView>
        {prompt}
    </>;
}
