import { type KeyboardEvent, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useCore } from '../../core-context';
import { useApiQuery, useSetApiData } from '../../query';
import { type AccountSettings, type Activity, type FunnelData, type FunnelResponse, paths, type StatsResponse } from './recruitment-data';
import { QueryNotice } from './query-notice';

type Period = 'month' | 'total';

function Switch({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: () => void; disabled?: boolean }) {
    return <button type="button" className={checked ? 'sw on' : 'sw'} role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={onChange} />;
}

type Mutation = { id: string; sr1Enabled: boolean };

export function useSettingMutation() {
    const setData = useSetApiData();
    const { api } = useCore();
    const mutation = useMutation({
        mutationFn: async ({ id, sr1Enabled }: Mutation) => {
            const saved = await api.request<{ sr1Enabled: boolean }>('PUT', `/recruitment/recruiters/${id}/sr1-enabled`, { sr1Enabled });
            const withSetting = (item: Activity) => item.account.id === id ? { ...item, account: { ...item.account, settings: { ...item.account.settings, sr1Enabled: saved.sr1Enabled } } } : item;
            setData<StatsResponse | undefined>(paths.stats, current => current && { ...current, activity: current.activity.map(withSetting) });
        }
    });
    const save = (id: string, sr1Enabled: boolean) => mutation.mutateAsync({ id, sr1Enabled });
    return { save, pending: mutation.isPending, error: mutation.isError };
}

export function TakingPanel({ accountId, settings }: { accountId: string; settings: AccountSettings }) {
    const { save, pending, error } = useSettingMutation();
    const taking = settings.sr1Enabled;
    const toggle = () => void save(accountId, !taking).catch(() => undefined);
    return <div className="pn rcq"><div className="rctk"><div><b>{taking ? 'You are taking applications' : 'You are not taking applications'}</b><small>{taking ? 'New applicants can be given to you' : 'New applicants are not given to you'}</small></div><Switch label="Take applications" checked={taking} disabled={pending} onChange={toggle} /></div>{error ? <div role="alert">Could not update application availability.</div> : null}</div>;
}

function Marker({ item, editable, onToggle, disabled }: { item: Activity; editable: boolean; onToggle: (change: Mutation) => void; disabled: boolean }) {
    const on = !!item.account.settings?.sr1Enabled;
    if (editable) return <Switch label={`${item.name} takes applications`} checked={on} disabled={disabled} onChange={() => onToggle({ id: item.account.id, sr1Enabled: !on })} />;
    return <span className={on ? 'rcon on' : 'rcon'} role="img" aria-label={on ? `${item.name} takes applications` : `${item.name} does not take applications`} />;
}

export const activityTotal = (item: Activity) => item.active + item.accepted + item.rejected;

export function ActivityPanel({ activity, lead, me, phone }: { activity: Activity[]; lead: boolean; me: string; phone?: boolean }) {
    const { save, pending, error } = useSettingMutation();
    const toggle = (change: Mutation) => void save(change.id, change.sr1Enabled).catch(() => undefined);
    if (phone) return <div className="pn rcq"><h3>SR1 activity</h3>{error ? <div role="alert">Could not update application availability.</div> : null}<div>{activity.map(item => <div className="lrow s56 pav" key={item.account.id}><Marker item={item} editable={lead || item.account.id === me} disabled={pending} onToggle={toggle} /><div><b>{item.name}</b><small>{`${item.active} active · ${item.accepted} accepted · ${item.rejected} rejected · ${activityTotal(item)} total`}</small></div></div>)}</div></div>;
    return <div className="pn rcq" data-testid="activity"><h3>SR1 activity</h3>{error ? <div role="alert">Could not update application availability.</div> : null}<div>
        <div className="rca h"><span /><span>SR1</span><span>Active</span><span>Accepted</span><span>Rejected</span><span>Total</span></div>
        {activity.map(item => <div className="rca" key={item.account.id}><Marker item={item} editable={lead || item.account.id === me} disabled={pending} onToggle={toggle} /><span>{item.name}</span><span>{item.active}</span><span>{item.accepted}</span><span>{item.rejected}</span><span>{activityTotal(item)}</span></div>)}
    </div></div>;
}

const share = (data: FunnelData, count: number) => data.stages.infoPageViews ? count / data.stages.infoPageViews * 100 : 0;

export function formatDuration(seconds: number): string {
    const rounded = Math.round(seconds);
    const minutes = Math.floor(rounded / 60);
    const rest = rounded % 60;
    return minutes === 0 ? `${rest}s` : `${minutes}m ${String(rest).padStart(2, '0')}s`;
}

function Funnel({ data }: { data: FunnelData }) {
    const { stages, avgDuration } = data;
    const rows: [string, number][] = [['Viewed the info page', stages.infoPageViews], ['Pressed Next', stages.infoPageNext], ['Created an account', stages.accountCreated], ['Confirmed their email', stages.emailConfirmed], ['Linked TeamSpeak and Discord', stages.commsLinked], ['Submitted an application', stages.applicationSubmitted]];
    return <>
        <div className="rck">Funnel</div>
        <div>{rows.map(([label, count], index) => <div className="rcf" key={label}><div className="rcfl">{label}<span><b>{count}</b>{index && stages.infoPageViews ? <small>{`${Math.round(share(data, count))}%`}</small> : null}</span></div><div className="br"><i style={{ width: `${index ? share(data, count).toFixed(1) : stages.infoPageViews ? '100.0' : '0'}%` }} /></div></div>)}</div>
        <div className="rck">Time on the info page</div>
        <div>{[['All visitors', avgDuration.overall], ['Left without Next', avgDuration.bounced], ['Pressed Next', avgDuration.proceeded] as const].map(([label, value]) => <div className="rcl" key={label}>{label}<b>{formatDuration(Number(value))}</b></div>)}</div>
    </>;
}

export function StatisticsPanel({ stats }: { stats: StatsResponse | undefined }) {
    const [period, setPeriod] = useState<Period>('month');
    const funnel = useApiQuery<FunnelResponse>(paths.funnel);
    const pick = (value: Period) => () => setPeriod(value);
    const keys = (value: Period) => (event: KeyboardEvent) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); setPeriod(value); } };
    const option = (value: Period, label: string) => <span role="radio" aria-checked={period === value} tabIndex={0} className={period === value ? 'on' : undefined} onClick={pick(value)} onKeyDown={keys(value)}>{label}</span>;
    const yours = stats ? period === 'month' ? stats.yourStats.lastMonth : stats.yourStats.overall : [];
    const all = stats ? period === 'month' ? stats.sr1Stats.lastMonth : stats.sr1Stats.overall : [];
    const funnelData = funnel.data ? period === 'month' ? funnel.data.lastMonth : funnel.data.total : null;
    return <div className="pn rcq" data-testid="statistics"><h3>Statistics</h3>
        <div className="rcsg" role="radiogroup" aria-label="Period">{option('month', 'Last month')}{option('total', 'Total')}</div>
        {stats ? <div><div className="rcy h"><span /><span>You</span><span>All SR1</span></div>{yours.map((stat, index) => <div className="rcy" key={stat.fieldName}><span>{stat.fieldName}</span><b>{stat.fieldValue}</b><b>{all[index]?.fieldValue ?? ''}</b></div>)}</div> : null}
        <QueryNotice name="funnel" pending={funnel.isPending} error={funnel.isError} retry={() => void funnel.refetch()} />
        {funnelData ? <Funnel data={funnelData} /> : null}
    </div>;
}
