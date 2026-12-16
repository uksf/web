import { Link, useParams } from 'react-router-dom';
import { Facts, Icon, Pill, Section } from '../../../ops-missions-bits';
import { MissionStatus, OperationStatus, missionPath, operationPath, useCan, useIntel, useMissions, useOperation, type MissionDto, type Operation } from './data';
import { autoLaunchPending, fileMissing, mapLabel, mapOfFile, missionOpen, missionSpan, missionStatus, nextMission, operationStatus, playedSummary, plural, when } from './format';
import { LaunchButton } from './launch';
import { OpsLayout } from './ops-layout';
import { Body, Gallery, IntelList, LinkButton } from './parts';
import { Pickers } from './pickers';
import { RichView, richTextPlain } from './rich-view';
import { queryState } from './states';

const missingFile = { color: '#e06c5a' };

export function MissionTile({ campaignId, dto, next }: { campaignId: string; dto: MissionDto; next?: MissionDto }) {
    const { mission } = dto;
    const state = missionStatus(dto, next);
    const path = missionPath(campaignId, mission.operationId, mission.id);
    const missing = fileMissing(dto);
    const warno = richTextPlain(mission.warno);
    const facts: [string, string, { color: string }?][] = [['event', when(mission.scheduledTime)], ['map', mapLabel(mapOfFile(mission.missionName)) || 'No map']];
    facts.push(missing ? ['warning', 'No mission file', missingFile] : ['dns', dto.serverName || 'No server']);
    return <div className={next?.mission.id === mission.id ? 'pn mc nn' : 'pn mc'} data-testid="mission-tile">
        <div className="h"><Link to={path}><b>{mission.title}</b></Link><Pill status={state.tone ?? state.status} /></div>
        <Facts items={facts} />
        {warno ? <p>{warno}</p> : <p className="emp">No WARNO yet</p>}
        <div className="ft">
            {mission.status === MissionStatus.Complete
                ? <>{mission.sessionId ? <LinkButton kind="b2" small icon="article" label="AAR" to={`/operations/aar?session=${encodeURIComponent(mission.sessionId)}`} /> : null}
                    <LinkButton kind="b2" small icon="arrow_forward" label="Open" to={path} /></>
                : <><LinkButton kind="b2" small icon="description" label="WARNO" to={`${path}/warno`} /><span className="f" />
                    {missionOpen(mission) && autoLaunchPending(mission) && !missing ? <span className="mu2" title={`Launches by itself at ${when(mission.scheduledTime).split(', ')[1]}`}><Icon name="schedule" /></span> : null}
                    <LaunchButton small dto={dto} campaignId={campaignId} /></>}
        </div>
    </div>;
}

function OperationDetail({ campaignId, operation, missions }: { campaignId: string; operation: Operation; missions: MissionDto[] }) {
    const can = useCan();
    const intel = useIntel({ campaignId, operationId: operation.id });
    const ordered = [...missions].sort((a, b) => Date.parse(b.mission.scheduledTime) - Date.parse(a.mission.scheduledTime));
    const next = nextMission(missions);
    const past = operation.status === OperationStatus.Past;
    const base = operationPath(campaignId, operation.id);
    const facts: [string, string][] = [['date_range', missionSpan(missions)], ['flag', plural(missions.length, 'mission')]];
    if (missions.length) facts.push(['task_alt', playedSummary(missions)]);
    return <div className="pn trd">
        <div className="ch detail-heading"><div className="detail-title"><b className="h2x">{operation.title}</b><Pill status={operationStatus(operation.status)} /></div>
            {can.command ? <div className="detail-actions"><LinkButton kind="b2" icon="edit" label="Edit" to={`${base}/edit`} />
            {past ? null : <LinkButton kind="b1" icon="add" label="New mission" to={`${base}/missions/new`} />}</div> : null}</div>
        <Facts items={facts} />
        <Section title="Brief" />
        {operation.brief ? <RichView value={operation.brief} className="prose" label="Operation brief" /> : <div className="prose emp">No brief</div>}
        <Gallery title="Missions" items={ordered} initial={ordered.findIndex(dto => dto.mission.id === next?.mission.id)}
            render={dto => <MissionTile campaignId={campaignId} dto={dto} next={next} key={dto.mission.id} />}
            empty={<div className="pn mc emp eic"><Icon name="description" />No missions yet</div>} />
        <Section title="Operation intel">{can.command && !past ? <><span className="f" /><Link className="lk2" to={`${base}/intel/new`}><Icon name="add" />Add intel</Link></> : null}</Section>
        <IntelList pages={intel.data ?? []} base={base} />
    </div>;
}

export function OperationPage() {
    const { campaignId = '', operationId = '' } = useParams();
    const operation = useOperation(campaignId, operationId);
    const missions = useMissions(campaignId, operationId);
    const status = queryState([operation, missions], 'Operation failed to load',
        { title: 'Operation not found', detail: 'The operation may have been deleted, or the link is wrong',
        back: { label: 'Back to the campaign', to: `/operations/campaigns/${campaignId}` } });
    if (status || !operation.data || !missions.data) return <OpsLayout tab="Campaigns" variant="c2" status={status} />;
    return <OpsLayout tab="Campaigns" variant="c2">
        <Body>
            <Pickers place={{ campaignId, operationId }} />
            <OperationDetail campaignId={campaignId} operation={operation.data} missions={missions.data} />
        </Body>
    </OpsLayout>;
}
