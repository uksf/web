import { useAuthState } from '../../../core/auth-context';
import type { Permission } from '../../../core/permissions';
import { useApiQuery } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { ContourLoader } from '../../../ui/contour-loader';
import { useActionCounts, useFunding } from './home-actions';
import { discordUrl, onlineCount, teamspeakGroups, teamspeakUrl, useDiscordOnline, useInstagram, useTeamspeakOnline } from './home-data';
import type { Application, OnlineAccounts } from './home-data';
import { ApplicantHero, GuestHero, HeroFrame, memberHero } from './home-hero';
import { LiveBanner, opHero } from './home-op-hero';
import { awaitsServerState, isLive, nextMainOp, useSchedule, type MissionAo, type RunningServers, type ScheduledOp } from './home-schedule';
import { ActionNeeded, Funding, Week } from './home-side';
import './home.css';

function Discord() {
    const query = useDiscordOnline();
    const online = query.data?.available && query.data.onlineCount != null ? `${query.data.onlineCount} online` : 'Online count unavailable';
    const detail = query.isPending ? null : online;
    return <div className="pn cm" data-testid="discord">
        <div className="cr">
            <span className="ci" aria-hidden="true">forum</span>
            <span className="cn"><b>Discord</b>{detail ? <small>{detail}</small> : <span className="skl" />}</span>
            <a className="btn q sm" href={discordUrl} target="_blank" rel="noreferrer">Open</a>
        </div>
    </div>;
}

function TeamspeakGroups({ groups }: { groups: { title: string; names: string[] }[] }) {
    if (!groups.length) return <div className="tgs" />;
    return <div className="tgs"><div className="ta-split">
        {groups.map(group => <div className="tg" key={group.title}>
            <small>{group.title}</small>
            {group.names.map(name => <span key={name}>{name}</span>)}
        </div>)}
    </div></div>;
}

const teamspeakLoading = <div className="tgs"><div className="tg"><small className="skl" /><span className="skl" /><span className="skl" /></div></div>;

function Teamspeak() {
    const query = useTeamspeakOnline();
    const count = onlineCount(query.data);
    const detail = query.isPending ? null : query.isError ? 'Online list unavailable' : count ? `${count} online` : 'Nobody on';
    return <div className="pn cm" data-testid="teamspeak">
        <div className="cr">
            <span className="ci" aria-hidden="true">headset_mic</span>
            <span className="cn"><b>TeamSpeak</b>{detail ? <small>{detail}</small> : <span className="skl" />}</span>
            <a className="btn q sm" href={teamspeakUrl}>Join</a>
        </div>
        {query.isPending ? teamspeakLoading : <TeamspeakGroups groups={teamspeakGroups(query.data)} />}
    </div>;
}

function Gallery() {
    const query = useInstagram();
    const images = (query.data ?? []).filter(image => image.base64 || image.media_url).slice(0, 5);
    if (!images.length) return null;
    return <section className="gal mos" aria-label="UKSF in action" data-testid="gallery">
        {images.map(image => <img key={image.id} src={image.base64 || image.media_url} alt="UKSF in action" />)}
    </section>;
}

type LiveServer = { id: string; name: string; status: { running: boolean; startedAt: string | null; mission: string | null; map: string | null; ao: MissionAo | null } };

const serverViewers: Permission[] = ['NCO', 'SERVERS', 'COMMAND'];

const firstLoad = (query: { isFetched: boolean; fetchStatus: string }) => !query.isFetched && query.fetchStatus !== 'paused';

function useRunningServers(permissions: Permission[]): { running: RunningServers; servers: LiveServer[] } {
    const path = permissions.some(permission => serverViewers.includes(permission)) ? '/gameservers' : null;
    const query = useApiQuery<{ servers: LiveServer[] }>(path, { refetchInterval: 60_000 });
    const servers = (query.data?.servers ?? []).filter(server => server.status.running && server.status.startedAt && server.status.mission);
    if (query.isSuccess) return { running: 'known', servers };
    return { running: path && firstLoad(query) ? 'loading' : 'unreadable', servers };
}

function standaloneOp(server: LiveServer | undefined): ScheduledOp | null {
    if (!server?.status.startedAt) return null;
    const started = new Date(server.status.startedAt);
    return {
        title: server.status.mission!, operation: '', start: started, launchedAt: started, map: server.status.map ?? '', server: server.name,
        hasWarno: false, warnoPath: '', complete: false, ao: server.status.ao ?? null, launchedServerId: server.id
    };
}

const serverMissions = (servers: LiveServer[]) => servers.map(server => ({ id: server.id, mission: server.status.mission, running: server.status.running }));

function chooseOp(scheduled: ScheduledOp | null, now: Date, running: RunningServers, servers: LiveServer[]): ScheduledOp | null {
    if (scheduled && isLive(scheduled, now, running, serverMissions(servers))) {
        const matched = servers.find(server => server.id === scheduled.launchedServerId);
        return { ...scheduled, ao: matched?.status.ao ?? scheduled.ao };
    }
    return standaloneOp(servers[0]) ?? (scheduled ? { ...scheduled, launchedAt: null } : null);
}

function HeroLoading() {
    return <section className="hero pn app-hero-loading" aria-busy="true" data-testid="hero"><ContourLoader className="app-hero-sand" /><p role="status">Loading operations</p></section>;
}

function MemberHome({ phone }: { phone: boolean }) {
    const { account, permissions } = useAuthState();
    const schedule = useSchedule();
    const online = useApiQuery<OnlineAccounts>('/teamspeak/onlineAccounts', { staleTime: 0 });
    const funding = useFunding();
    const reviewer = permissions.includes('COMMAND') || permissions.includes('RECRUITER');
    const counts = useActionCounts(account?.id ?? '', permissions.includes('COMMAND'), permissions.includes('RECRUITER'));
    const { running, servers } = useRunningServers(permissions);
    const now = new Date();
    const missions = serverMissions(servers);
    const scheduled = schedule.data ? nextMainOp(schedule.data, now, running, missions) : null;
    const op = chooseOp(scheduled, now, running, servers);
    const waiting = firstLoad(schedule) || (scheduled && awaitsServerState(scheduled, now, running));
    const hero = waiting ? <HeroLoading /> : <HeroFrame {...(op ? opHero(op, phone) : memberHero(phone, schedule.isSuccess))} />;
    const live = op?.launchedAt ? <LiveBanner title={op.title} launchedAt={op.launchedAt} online={online.data ? onlineCount(online.data) : null} /> : null;
    const action = reviewer ? <ActionNeeded counts={counts} /> : null;
    const week = schedule.data ? <Week ops={schedule.data} now={now} phone={phone} running={running} servers={missions} /> : null;
    const fund = funding.data ? <Funding month={funding.data} /> : null;
    if (phone) return <div className="app-home phone" data-testid="home">{action}{live}{hero}{week}{fund}<Discord /><Teamspeak /></div>;
    return <div className="vh-m app-home" data-testid="home">
        {live}{hero}
        <aside className="side" data-testid="sidebar">{action}{week}{fund}<Discord /><Teamspeak /></aside>
    </div>;
}

export function HomePage() {
    const phone = usePhone();
    const { account, permissions } = useAuthState();
    if (permissions.includes('MEMBER')) return <MemberHome phone={phone} />;
    const application = account?.application as Application | undefined;
    const guest = permissions.includes('UNLOGGED');
    const hero = guest ? <GuestHero phone={phone} /> : application ? <ApplicantHero phone={phone} application={application} /> : <HeroFrame {...memberHero(phone)} />;
    const gallery = guest ? <Gallery /> : null;
    if (phone) return <div className="app-home phone" data-testid="home">{hero}{gallery}<Discord /><Teamspeak /></div>;
    return <div className="vh-m app-home" data-testid="home">
        {hero}
        <aside className="side" data-testid="sidebar"><Discord /><Teamspeak /></aside>
        {gallery}
    </div>;
}
