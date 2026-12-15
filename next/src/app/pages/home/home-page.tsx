import { useAuthState } from '../../../core/auth-context';
import { useApiQuery } from '../../query';
import { usePhone } from '../../shell/use-phone';
import { useActionCounts, useFunding } from './home-actions';
import { discordUrl, onlineCount, teamspeakGroups, teamspeakUrl, useDiscordOnline, useInstagram, useTeamspeakOnline, type Application, type OnlineAccounts } from './home-data';
import { ApplicantHero, GuestHero, HeroFrame, MemberHero } from './home-hero';
import { LiveBanner, OpHero } from './home-op-hero';
import { nextMainOp, useSchedule, type MissionAo, type ScheduledOp } from './home-schedule';
import { ActionNeeded, Funding, Week } from './home-side';
import './home.css';

function Discord() {
    const query = useDiscordOnline();
    const detail = query.isPending ? null : query.data?.available && query.data.onlineCount != null ? `${query.data.onlineCount} online` : 'Online count unavailable';
    return <div className="pn cm" data-testid="discord"><div className="cr"><span className="ci" aria-hidden="true">forum</span><span className="cn"><b>Discord</b>{detail ? <small>{detail}</small> : <span className="skl" />}</span><a className="btn q sm" href={discordUrl} target="_blank" rel="noreferrer">Open</a></div></div>;
}

function Teamspeak() {
    const query = useTeamspeakOnline();
    const groups = teamspeakGroups(query.data);
    const count = onlineCount(query.data);
    const detail = query.isPending ? null : query.isError ? 'Online list unavailable' : count ? `${count} online` : 'Nobody on';
    return <div className="pn cm" data-testid="teamspeak"><div className="cr"><span className="ci" aria-hidden="true">headset_mic</span><span className="cn"><b>TeamSpeak</b>{detail ? <small>{detail}</small> : <span className="skl" />}</span><a className="btn q sm" href={teamspeakUrl}>Join</a></div>
        {query.isPending ? <div className="tgs"><div className="tg"><small className="skl" /><span className="skl" /><span className="skl" /></div></div>
            : <div className="tgs">{groups.length ? <div className="ta-split">{groups.map(group => <div className="tg" key={group.title}><small>{group.title}</small>{group.names.map(name => <span key={name}>{name}</span>)}</div>)}</div> : null}</div>}
    </div>;
}

function Gallery() {
    const query = useInstagram();
    const images = (query.data ?? []).filter(image => image.base64 || image.media_url).slice(0, 5);
    if (!images.length) return null;
    return <section className="gal mos" aria-label="UKSF in action" data-testid="gallery">{images.map(image => <img key={image.id} src={image.base64 || image.media_url} alt="UKSF in action" />)}</section>;
}

type LiveServer = { id: string; name: string; status: { running: boolean; startedAt: string | null; mission: string | null; map: string | null; ao: MissionAo | null } };

function MemberHome({ phone }: { phone: boolean }) {
    const { account, permissions } = useAuthState();
    const schedule = useSchedule();
    const online = useApiQuery<OnlineAccounts>('/teamspeak/onlineAccounts', { staleTime: 0 });
    const funding = useFunding();
    const reviewer = permissions.includes('COMMAND') || permissions.includes('RECRUITER');
    const counts = useActionCounts(account?.id ?? '', permissions.includes('COMMAND'), permissions.includes('RECRUITER'));
    const servers = useApiQuery<{ servers: LiveServer[] }>(permissions.some(permission => ['NCO', 'SERVERS', 'COMMAND'].includes(permission)) ? '/gameservers' : null, { refetchInterval: 60_000 });
    const now = new Date();
    const running = servers.data?.servers.find(server => server.status.running && server.status.startedAt && server.status.mission);
    const runningId = servers.isSuccess ? (running?.id ?? null) : undefined;
    const scheduled = schedule.data ? nextMainOp(schedule.data, now, runningId) : null;
    const standalone: ScheduledOp | null = running && running.status.startedAt ? { title: running.status.mission!, operation: '', start: new Date(running.status.startedAt), launchedAt: new Date(running.status.startedAt), map: running.status.map ?? '', server: running.name, hasWarno: false, warnoPath: '', complete: false, ao: running.status.ao ?? null, launchedServerId: running.id } : null;
    const op = scheduled?.launchedAt ? { ...scheduled, ao: (running?.id === scheduled.launchedServerId ? running.status.ao : null) ?? scheduled.ao } : standalone ?? scheduled;
    const hero = schedule.isPending ? <HeroFrame phone={phone}><div className="k">Next main op</div><h1><span className="skl app-hero-skl" /></h1></HeroFrame>
        : op ? <OpHero op={op} phone={phone} /> : <MemberHero phone={phone} noOp={schedule.isSuccess} />;
    const live = op?.launchedAt ? <LiveBanner title={op.title} launchedAt={op.launchedAt} online={online.data ? onlineCount(online.data) : null} /> : null;
    const action = reviewer ? <ActionNeeded counts={counts} /> : null;
    const week = schedule.data ? <Week ops={schedule.data} now={now} phone={phone} runningServerId={runningId} /> : null;
    const fund = funding.data ? <Funding month={funding.data} /> : null;
    if (phone) return <div className="app-home phone" data-testid="home">{action}{live}{hero}{week}{fund}<Discord /><Teamspeak /></div>;
    return <div className="vh-m app-home" data-testid="home">{live}{hero}<aside className="side" data-testid="sidebar">{action}{week}{fund}<Discord /><Teamspeak /></aside></div>;
}

export function HomePage() {
    const phone = usePhone();
    const { account, permissions } = useAuthState();
    if (permissions.includes('MEMBER')) return <MemberHome phone={phone} />;
    const application = account?.application as Application | undefined;
    const hero = permissions.includes('UNLOGGED') ? <GuestHero phone={phone} /> : application ? <ApplicantHero phone={phone} application={application} /> : <MemberHero phone={phone} />;
    const gallery = permissions.includes('UNLOGGED') ? <Gallery /> : null;
    if (phone) return <div className="app-home phone" data-testid="home">{hero}{gallery}<Discord /><Teamspeak /></div>;
    return <div className="vh-m app-home" data-testid="home"><div className="app-home-main">{hero}{gallery}</div><aside className="side" data-testid="sidebar"><Discord /><Teamspeak /></aside></div>;
}
