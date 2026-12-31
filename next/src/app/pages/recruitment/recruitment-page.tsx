import { type ReactNode, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthState } from '../../../core/auth-context';
import { useApiQuery } from '../../query';
import { useHub } from '../../hubs';
import { usePhone } from '../../shell/use-phone';
import { Skeleton } from '../../skeleton';
import { PageFailed } from '../../states';
import { ApplicantCard, PhoneCard } from './applicant-cards';
import { History } from './history';
import { QueryNotice } from './query-notice';
import { type ActiveApplication, paths, refreshRecruitment, type Recruiter, sampleApplications, type StatsResponse } from './recruitment-data';
import { ActivityPanel, StatisticsPanel, TakingPanel } from './side-panels';
import '../../../ui/select.css';
import './recruitment.css';

type Tab = 'applications' | 'history' | 'statistics';

function ActiveList({ applications, me, Card }: { applications: ActiveApplication[]; me: string; Card: typeof ApplicantCard }) {
    const yours = applications.filter(item => item.account.application.recruiter === me);
    const others = applications.filter(item => item.account.application.recruiter !== me);
    if (!applications.length) return <>
        <div className="rch">Active applications<small>0</small></div>
        <div className="pn rcempty" data-testid="no-active"><i className="mi" aria-hidden="true">inbox</i><b>No active applications</b><small>New applications show here when an applicant submits</small></div>
    </>;
    return <>
        <div className="rch">Yours<small>{yours.length}</small></div>
        {yours.length ? yours.map(item => <Card key={item.account.id} application={item} />) : <div className="rcnone">You have no active applications</div>}
        {others.length ? <><div className="rch">Other applications<small>{others.length}</small></div>{others.map(item => <Card key={item.account.id} application={item} />)}</> : null}
    </>;
}

function PhoneTabs({ tab, setTab, count }: { tab: Tab; setTab: (tab: Tab) => void; count: number }) {
    const item = (id: Tab, label: string, badge?: number) => <button type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : undefined} onClick={() => setTab(id)}>{label}{badge === undefined ? null : <small>{badge}</small>}</button>;
    return <nav className="pseg" role="tablist" aria-label="Recruitment views">{item('applications', 'Applications', count)}{item('history', 'History')}{item('statistics', 'Statistics')}</nav>;
}

export function RecruitmentPage() {
    const phone = usePhone();
    const { account, permissions } = useAuthState();
    const [tab, setTab] = useState<Tab>('applications');
    const active = useApiQuery<ActiveApplication[]>(paths.active);
    const recruiters = useApiQuery<Recruiter[]>(paths.recruiters);
    const stats = useApiQuery<StatsResponse>(paths.stats);
    const client = useQueryClient();
    const refresh = () => void refreshRecruitment(client);
    useHub('all', { ReceiveAccountUpdate: refresh }, refresh);
    const lead = permissions.includes('RECRUITER_LEAD');
    const me = account?.id ?? '';
    const ownActivity = stats.data?.activity.find(item => item.account.id === me);
    const taking = ownActivity ? <TakingPanel accountId={me} settings={ownActivity.account.settings} /> : null;
    const activity = stats.data ? <ActivityPanel activity={stats.data.activity} lead={lead} me={me} phone={phone} /> : null;
    const list: ReactNode = active.isPending ? <Skeleton label="Loading applications"><ActiveList applications={sampleApplications} me="" Card={phone ? PhoneCard : ApplicantCard} /></Skeleton>
        : active.isError ? <PageFailed title="Active applications failed to load" onRetry={() => active.refetch()} />
            : <ActiveList applications={active.data} me={me} Card={phone ? PhoneCard : ApplicantCard} />;
    const history = <><QueryNotice name="recruiters" pending={false} error={recruiters.isError} retry={() => recruiters.refetch()} /><History recruiters={recruiters.data ?? []} loading={recruiters.isPending} /></>;
    const statsNotice = <QueryNotice name="statistics" pending={stats.isPending} error={stats.isError} retry={() => stats.refetch()} />;
    if (phone) return <div className="app-rec phone" data-testid="recruitment">
        <div className="ph"><div><h1>Recruitment</h1></div></div>
        <div className="p1body pq">
            <PhoneTabs tab={tab} setTab={setTab} count={active.data?.length ?? 0} />
            {tab === 'applications' ? <>{list}{statsNotice}{taking}{activity}</> : tab === 'history' ? history : <>{statsNotice}<StatisticsPanel stats={stats.data} /></>}
        </div>
    </div>;
    return <div className="app-rec" data-testid="recruitment">
        <div className="ph"><div><h1>Recruitment</h1></div></div>
        <div className="rc">
            <div className="rcm">
                {list}
                <div className="rch rcgap">History</div>
                {history}
            </div>
            <div className="rcs">{statsNotice}{taking}{activity}<StatisticsPanel stats={stats.data} /></div>
        </div>
    </div>;
}
