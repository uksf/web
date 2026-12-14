import { useAuthState } from '../../../core/auth-context';
import { usePhone } from '../../shell/use-phone';
import { discordUrl, onlineCount, teamspeakGroups, teamspeakUrl, useDiscordOnline, useInstagram, useTeamspeakOnline, type Application } from './home-data';
import { ApplicantHero, GuestHero, MemberHero } from './home-hero';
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

export function HomePage() {
    const phone = usePhone();
    const { account, permissions } = useAuthState();
    const application = account?.application as Application | undefined;
    const hero = permissions.includes('UNLOGGED') ? <GuestHero phone={phone} />
        : !permissions.includes('MEMBER') && application ? <ApplicantHero phone={phone} application={application} />
            : <MemberHero phone={phone} />;
    if (phone) return <div className="app-home phone" data-testid="home">{hero}<Gallery /><Discord /><Teamspeak /></div>;
    return <div className="vh-m app-home" data-testid="home"><div className="app-home-main">{hero}<Gallery /></div><aside className="side" data-testid="sidebar"><Discord /><Teamspeak /></aside></div>;
}
