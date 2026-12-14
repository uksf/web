import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Permission } from '../../../core/permissions';
import { useApiMutation, useApiQuery } from '../../query';
import { leaveRange, membership, type AccountSettings, type Loa, type PagedLoas, type ProfileAccount } from './profile-data';

export type Viewer = { mine: boolean; permissions: Permission[] };

const can = (viewer: Viewer, ...permissions: Permission[]) => permissions.some(permission => viewer.permissions.includes(permission));

export function DetailsCard({ account, viewer, onChangeName }: { account: ProfileAccount; viewer: Viewer; onChangeName: () => void }) {
    const personal = viewer.mine || can(viewer, 'NCO');
    const recruiter = can(viewer, 'RECRUITER');
    const application = account.application != null && (recruiter || viewer.mine);
    if (!personal && !application) return null;
    const service = account.membershipState === membership.member || account.membershipState === membership.discharged;
    return <section className="pn" aria-labelledby="details-title">
        <div className="dh"><h2 id="details-title">Details</h2>{viewer.mine ? <button type="button" className="btn q sm" onClick={onChangeName}>Change name</button> : null}</div>
        {personal ? <dl className="dl"><dt>Email</dt><dd>{account.email}</dd>{service || account.steamname ? <><dt>Steam ID</dt><dd>{account.steamname || 'Not connected'}</dd></> : null}</dl> : null}
        {application ? recruiter ? <Link className="lnk" to={`/recruitment/${account.id}`}><i aria-hidden="true">assignment</i>View application in Recruitment<i aria-hidden="true">chevron_right</i></Link>
            : <Link className="lnk" to="/application"><i aria-hidden="true">assignment</i>View application<i aria-hidden="true">chevron_right</i></Link> : null}
    </section>;
}

const loaPath = (selectionMode: string, viewMode: string, query: string) => `/loa?page=1&pageSize=15&query=${encodeURIComponent(query)}&selectionMode=${selectionMode}&dateMode=All&viewMode=${viewMode}`;

export function LeaveCard({ account, viewer }: { account: ProfileAccount; viewer: Viewer }) {
    const viewMode = viewer.mine ? 'Mine' : 'All';
    const query = viewer.mine ? '' : account.lastname ?? '';
    const current = useApiQuery<PagedLoas>(loaPath('Current', viewMode, query));
    const future = useApiQuery<PagedLoas>(loaPath('Future', viewMode, query));
    const own = (loa: Loa) => viewer.mine || loa.name === account.displayName;
    const now = (current.data?.data ?? []).filter(own);
    const leave = [...now, ...(future.data?.data ?? []).filter(own)];
    const reason = (loa: Loa) => viewer.mine || loa.inChainOfCommand || can(viewer, 'NCO', 'COMMAND', 'RECRUITER');
    return <section className="pn" aria-labelledby="leave-title">
        <h2 id="leave-title">Leave</h2>
        {current.isError || future.isError ? <div className="lvn off"><i className="mi" aria-hidden="true">cloud_off</i>Leave did not load</div>
            : current.isPending ? <div className="lvn wait"><i className="mi" aria-hidden="true">hourglass_empty</i>Loading leave</div>
                : now.length ? <div className="lvn on"><i className="mi" aria-hidden="true">event_busy</i>On leave</div> : <div className="lvn"><i className="mi" aria-hidden="true">event_available</i>Not on leave</div>}
        {leave.map(loa => <div className="lv" key={loa.id}><span>{leaveRange(loa.start, loa.end)}</span>{reason(loa) ? <em>{loa.reason}</em> : null}</div>)}
    </section>;
}

const connections = [['sports_esports', 'Steam'], ['forum', 'Discord'], ['headset_mic', 'TeamSpeak']] as const;
export type Service = typeof connections[number][1];

export function ConnectionsCard({ account, onConnect }: { account: ProfileAccount; onConnect: (service: Service) => void }) {
    const connected: Record<Service, boolean> = { Steam: !!account.steamname, Discord: !!account.discordId, TeamSpeak: !!account.teamspeakIdentities?.length };
    return <section className="pn" aria-labelledby="connections-title">
        <h2 id="connections-title">Connections</h2>
        {connections.map(([icon, name]) => <div className="cnr" key={name}><i aria-hidden="true">{icon}</i><div className="tx"><b>{name}</b>{connected[name] ? <span className="ok">Connected</span> : <span>Not connected</span>}</div><button type="button" className="btn q sm" aria-label={`${connected[name] ? 'Reconnect' : 'Connect'} ${name}`} onClick={() => onConnect(name)}>{connected[name] ? 'Reconnect' : 'Connect'}</button></div>)}
    </section>;
}

const settingLabels: [keyof AccountSettings, string][] = [['notificationsEmail', 'Email notifications'], ['notificationsTeamspeak', 'TeamSpeak notifications'], ['sr1Enabled', 'Taking applications']];
const defaults: AccountSettings = { notificationsEmail: true, notificationsTeamspeak: true, sr1Enabled: true };

export function SettingsCard({ account, viewer, onSaved }: { account: ProfileAccount; viewer: Viewer; onSaved: () => void }) {
    const save = useApiMutation<AccountSettings>('PUT', `/accounts/${encodeURIComponent(account.id)}/updatesetting`);
    const [local, setLocal] = useState<AccountSettings | null>(null);
    const settings = local ?? account.settings ?? defaults;
    const toggle = (key: keyof AccountSettings) => {
        if (save.isPending) return;
        const next = { ...settings, [key]: !settings[key] };
        setLocal(next);
        save.mutate(next, { onSettled: () => { setLocal(null); onSaved(); } });
    };
    const shown = settingLabels.filter(([key]) => key !== 'sr1Enabled' || can(viewer, 'RECRUITER'));
    return <section className="pn" aria-labelledby="settings-title">
        <h2 id="settings-title">Settings</h2>
        {shown.map(([key, label]) => <div className="st" key={key}><button type="button" id={`setting-${key}`} className={settings[key] ? 'cb on' : 'cb'} role="checkbox" aria-checked={settings[key]} disabled={save.isPending} onClick={() => toggle(key)}><i aria-hidden="true">check</i></button><label htmlFor={`setting-${key}`}>{label}</label></div>)}
        {save.error ? <p className="err" role="alert">{save.error.error}</p> : null}
    </section>;
}
