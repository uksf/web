import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Facts, Icon, Pill, Section } from '../../../ops-missions-bits';
import { MissionStatus, countFailure, counted, errorText, missionPath, operationPath, recount, useCan, useIntel, useMissions, useMission, useSend, type MissionDto, type Place } from './data';
import { clock, fileMissing, launchesByItself, mapLabel, mapOfFile, missingFile, missionStatus, nextMission, plural, when } from './format';
import { LaunchButton } from './launch';
import { OpsLayout } from './ops-layout';
import { Body, ConfirmDelete, IntelList, LinkButton, StateCard } from './parts';
import { Pickers } from './pickers';
import { RichView, parseRichText } from './rich-view';
import { queryState } from './states';

export function headings(value: string): string[] {
    const found: string[] = [];
    let line = '';
    for (const op of parseRichText(value).ops) {
        if (typeof op.insert !== 'string') { line = ''; continue; }
        const parts = op.insert.split('\n');
        for (let index = 0; index < parts.length - 1; index++) {
            line += parts[index];
            if (index === parts.length - 2 && op.attributes?.header === 3 && line.trim()) found.push(line.trim());
            line = '';
        }
        line += parts[parts.length - 1];
    }
    return found;
}

function Contents({ items }: { items: string[] }) {
    const [active, setActive] = useState(0);
    const jump = (index: number) => {
        setActive(index);
        const target = index === items.length - 1 ? document.getElementById('mission-intel') : document.querySelectorAll('.wd h3')[index];
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    return <div className="tocw"><nav className="toc" aria-label="On this page"><b>On this page</b>
        {items.map((item, index) => <a href={`#${index}`} className={index === active ? 'on' : ''} key={`${index}${item}`}
        onClick={event => { event.preventDefault(); jump(index); }}>{item}</a>)}</nav></div>;
}

export function missionFacts(dto: MissionDto): [string, string, { color: string }?][] {
    const { mission } = dto;
    const facts: [string, string, { color: string }?][] = [['event', when(mission.scheduledTime)], ['dns', dto.serverName || 'No server'], ['map', mapLabel(mapOfFile(mission.missionName)) || 'No map']];
    facts.push(fileMissing(dto) ? ['warning', 'No mission file', missingFile] : ['description', mission.missionName]);
    if (launchesByItself(dto)) facts.push(['schedule', `Launches by itself at ${clock(new Date(mission.scheduledTime))}`]);
    if (mission.launchedAt) facts.push(['play_circle', `Launched ${when(mission.launchedAt)}`]);
    return facts;
}

function MissionDetail({ place, dto, next }: { place: Required<Place>; dto: MissionDto; next?: MissionDto }) {
    const { campaignId, operationId } = place;
    const { mission } = dto;
    const can = useCan();
    const navigate = useNavigate();
    const intelQuery = useIntel(place);
    const intel = intelQuery.data ?? [];
    const { send, pending } = useSend();
    const [deleting, setDeleting] = useState(false);
    const [failed, setFailed] = useState('');
    const intelSummary = counted([intelQuery])
        ? `This deletes the WARNO and ${plural(intel.length, 'intel page')}`
        : `${countFailure([intelQuery], 'Intel pages could not be counted.')} This also deletes the WARNO and its intel pages.`;
    const state = missionStatus(dto, next);
    const base = missionPath(campaignId, operationId, mission.id);
    const played = mission.status === MissionStatus.Complete;
    const toc = mission.warno ? [...headings(mission.warno), 'Intel'] : [];
    const confirmDelete = () => send('DELETE',
        `/campaigns/${campaignId}/operations/${operationId}/missions/${mission.id}`).then(() => navigate(operationPath(campaignId, operationId)),
        error => { setDeleting(false); setFailed(errorText(error, 'Delete failed')); });
    const dialog = deleting ? <ConfirmDelete title={`Delete ${mission.title}?`} summary={intelSummary}
        action="Delete mission" pending={pending} onCancel={() => setDeleting(false)} onConfirm={confirmDelete} /> : undefined;
    const aar = played && mission.sessionId ? <LinkButton kind="b1" icon="article" label="Open the AAR" to={`/operations/aar?session=${encodeURIComponent(mission.sessionId)}`} /> : null;
    return <Body dialog={dialog}>
        <Pickers place={place} />
        <div className="pn trd full">
            <div className="ch detail-heading"><div className="detail-title"><b className="h2x">{mission.title}</b><Pill status={state.status} tone={state.tone} /></div><div className="detail-actions">
                {can.command ? <LinkButton kind="b2" icon="edit" label="Edit" to={`${base}/edit`} /> : null}
                {can.command && !played ? <button type="button" className="b3 icb lg" aria-label="Delete mission"
                    onClick={() => { recount([intelQuery]); setDeleting(true); }} data-tip="Delete"><Icon name="delete_outline" className="dlx" /></button> : null}
                {played ? aar : <LaunchButton dto={dto} campaignId={campaignId} label="Launch now" />}
            </div></div>
            {failed ? <div data-feedback-secret className="err" role="alert">{failed}</div> : null}
            <Facts items={missionFacts(dto)} />
            {mission.warno
                ? <>
                    {toc.length > 1 ? <Contents items={toc} /> : null}
                    <Section title="WARNO">{can.command ? <><span className="f" /><Link className="lk2" to={`${base}/warno`}><Icon name="edit" />Edit WARNO</Link></> : null}</Section>
                    <RichView value={mission.warno} className="wd" label="WARNO" />
                </>
                : <>
                    <Section title="WARNO" />
                    <StateCard icon="description" title="No WARNO yet"
                        detail={can.command ? 'Write the WARNO so members can read it before the mission' : 'Command has not written the WARNO yet'}
                        action={can.command ? <LinkButton kind="b1" icon="edit" label="Write the WARNO" to={`${base}/warno`} /> : undefined} />
                </>}
            <div id="mission-intel"><Section title="Intel">{can.command ? <><span className="f" /><Link className="lk2" to={`${base}/intel/new`}><Icon name="add" />Add intel</Link></> : null}</Section></div>
            <IntelList pages={intel} base={base} />
        </div>
    </Body>;
}

export function MissionPage() {
    const { campaignId = '', operationId = '', missionId = '' } = useParams();
    const mission = useMission(campaignId, operationId, missionId);
    const missions = useMissions(campaignId, operationId);
    const status = queryState([mission, missions], 'Mission failed to load',
        { title: 'Mission not found', detail: 'The mission may have been deleted, or the link is wrong',
        back: { label: 'Back to the operation', to: operationPath(campaignId, operationId) } });
    if (status || !mission.data || !missions.data) return <OpsLayout tab="Campaigns" variant="c5" status={status} />;
    const variant = mission.data.mission.warno ? 'c5' : 'c8';
    return <OpsLayout tab="Campaigns" variant={variant}><MissionDetail place={{ campaignId, operationId, missionId }} dto={mission.data} next={nextMission(missions.data)} /></OpsLayout>;
}
