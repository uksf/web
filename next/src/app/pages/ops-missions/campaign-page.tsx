import { Link, useParams } from 'react-router-dom';
import { Facts, Icon, Pill, Section } from '../../../ops-missions-bits';
import { CampaignStatus, MissionStatus, campaignPath, missionPath, operationPath, useCampaign, useCampaignMissions, useCan, useIntel, useOperations, type Campaign, type MissionDto, type Operation } from './data';
import { autoLaunchPending, campaignDates, campaignMaps, campaignStatus, clock, mapLabel, mapOfFile, missionSpan, nextMission, operationStatus, playedSummary, plural, untilText, weekday, when } from './format';
import { OpsLayout } from './ops-layout';
import { Body, Gallery, IntelList, LinkButton, StateCard } from './parts';
import { Pickers, AllCampaignsBar } from './pickers';
import { RichView, richTextPlain } from './rich-view';
import { queryState } from './states';

export function OperationTile({ campaignId, operation, missions }: { campaignId: string; operation: Operation; missions: MissionDto[] }) {
    const own = missions.filter(dto => dto.mission.operationId === operation.id).sort((a, b) => Date.parse(b.mission.scheduledTime) - Date.parse(a.mission.scheduledTime));
    const brief = richTextPlain(operation.brief);
    return <div className={operation.status === 1 ? 'pn oc cur' : 'pn oc'} data-testid="operation-tile">
        <div className="h"><b>{operation.title}</b><Pill status={operationStatus(operation.status)} /></div>
        <Facts items={[['date_range', missionSpan(own)]]} style={{ fontSize: 13 }} />
        {brief ? <p>{brief}</p> : <p className="emp">No brief yet</p>}
        {own.length ? <><div className="sum">{playedSummary(own)}</div>
            <ul>{own.slice(0, 3).map(dto => { const played = dto.mission.status === MissionStatus.Complete;
            return <li key={dto.mission.id}><Icon name={played ? 'check_circle' : 'radio_button_unchecked'} className={played ? undefined : 'o'} />{dto.mission.title}
            <small>{weekday(new Date(dto.mission.scheduledTime))}</small></li>; })}</ul></>
            : <div className="emp eic"><Icon name="description" />No missions yet</div>}
        <div className="ft"><LinkButton kind="b2" small after icon="chevron_right" label="Open operation" to={operationPath(campaignId, operation.id)} /></div>
    </div>;
}

function NextMission({ campaign, operations, next }: { campaign: Campaign; operations: Operation[]; next: MissionDto }) {
    const operation = operations.find(item => item.id === next.mission.operationId);
    const path = missionPath(campaign.id, next.mission.operationId, next.mission.id);
    const facts: [string, string][] = [['event', `${when(next.mission.scheduledTime)} · ${untilText(next.mission.scheduledTime)}`]];
    const map = mapLabel(mapOfFile(next.mission.missionName));
    if (map) facts.push(['map', map]);
    if (autoLaunchPending(next.mission)) facts.push(['schedule', `Launches by itself at ${clock(new Date(next.mission.scheduledTime))}`]);
    return <div className="pn nxl" data-testid="next-mission">
        <span><span className="k2">{`Next mission · ${campaign.name} › ${operation?.title ?? ''}`}</span><b className="t">{next.mission.title}</b><Facts items={facts} /></span>
        <span className="ac"><LinkButton kind="b2" icon="description" label="Read the WARNO" to={`${path}/warno`} /><LinkButton kind="b1" icon="arrow_forward" label="Open mission" to={path} /></span>
    </div>;
}

function CampaignDetail({ campaign, operations, missions }: { campaign: Campaign; operations: Operation[]; missions: MissionDto[] }) {
    const can = useCan();
    const intel = useIntel({ campaignId: campaign.id });
    const past = campaign.status === CampaignStatus.Past;
    const next = campaign.status === CampaignStatus.Current ? nextMission(missions) : undefined;
    const ordered = [...operations].reverse();
    const facts: [string, string][] = [['public', campaignMaps(missions) || 'No map yet'], ['date_range', campaignDates(campaign)], ['flag', `${plural(operations.length, 'operation')} · ${plural(missions.length, 'mission')}`]];
    return <>
        {next ? <NextMission campaign={campaign} operations={operations} next={next} /> : null}
        <div className="pn trd">
            <div className="ch detail-heading"><div className="detail-title"><b className="h2x">{campaign.name}</b><Pill status={campaignStatus(campaign.status)} /></div>
                {can.command ? <div className="detail-actions"><LinkButton kind="b2" icon="edit" label="Edit" to={`${campaignPath(campaign.id)}/edit`} />
                {past ? null : <LinkButton kind="b1" icon="add" label="New operation" to={`${campaignPath(campaign.id)}/operations/new`} />}</div> : null}</div>
            <Facts items={facts} />
            <Section title="Brief" />
            {campaign.summary ? <RichView value={campaign.summary} className="prose" label="Campaign brief" /> : <div className="prose emp">No brief</div>}
            <Gallery title="Operations" items={ordered} initial={ordered.findIndex(operation => operation.status === 1)}
                render={operation => <OperationTile campaignId={campaign.id} operation={operation} missions={missions} key={operation.id} />}
                empty={<div className="pn oc emp eic"><Icon name="flag" />No operations yet</div>} />
            <Section title="Campaign intel">{can.command && !past ? <><span className="f" /><Link className="lk2" to={`${campaignPath(campaign.id)}/intel/new`}><Icon name="add" />Add intel</Link></> : null}</Section>
            <IntelList pages={intel.data ?? []} base={campaignPath(campaign.id)} />
        </div>
    </>;
}

export function CampaignPage() {
    const { campaignId = '' } = useParams();
    const campaign = useCampaign(campaignId);
    const operations = useOperations(campaignId);
    const missions = useCampaignMissions(campaignId);
    if (campaign.error?.statusCode === 404) {
        return <OpsLayout tab="Campaigns" variant="c4"><Body><AllCampaignsBar />
            <StateCard icon="search_off" title="Campaign not found" detail="The campaign may have been deleted, or the link is wrong"
            action={<LinkButton kind="b2" icon="arrow_back" label="All campaigns" to="/operations/campaigns" />} /></Body></OpsLayout>;
    }
    const status = queryState([campaign, operations, missions], 'Campaign failed to load');
    if (status || !campaign.data || !operations.data || !missions.data) return <OpsLayout tab="Campaigns" variant="c1" status={status} />;
    return <OpsLayout tab="Campaigns" variant="c1">
        <Body>
            <Pickers place={{ campaignId }} />
            <CampaignDetail campaign={campaign.data} operations={operations.data} missions={missions.data} />
        </Body>
    </OpsLayout>;
}
