import { Link, useParams } from 'react-router-dom';
import { Facts, Icon, Pill, Section } from '../../../ops-missions-bits';
import { CampaignStatus, MissionStatus, campaignPath, missionPath, operationPath, useCampaign, useCampaignMissions, useCan, useIntel, useOperations, type Campaign, type MissionSummary, type Operation } from './data';
import { campaignDates, campaignMaps, campaignStatus, missionSpan, nextMission, nextMissionFacts, operationStatus, playedSummary, plural, weekday } from './format';
import { usePhone } from '../../shell/use-phone';
import { OpsLayout } from './ops-layout';
import { Body, Gallery, IntelList, LinkButton, StateCard } from './parts';
import { Pickers, AllCampaignsBar } from './pickers';
import { BriefView } from './brief-view';
import { richTextPlain } from './rich-view';
import { queryState } from './states';

export function OperationTile({ campaignId, operation, missions }: { campaignId: string; operation: Operation; missions: MissionSummary[] }) {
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

function NextMission({ campaign, operations, next }: { campaign: Campaign; operations: Operation[]; next: MissionSummary }) {
    const operation = operations.find(item => item.id === next.mission.operationId);
    const phone = usePhone();
    const path = missionPath(campaign.id, next.mission.operationId, next.mission.id);
    const label = phone ? `Next mission · ${operation?.title ?? ''}` : `Next mission · ${campaign.name} › ${operation?.title ?? ''}`;
    return <div className="pn nxl" data-testid="next-mission">
        <span><span className="k2">{label}</span><b className="t">{next.mission.title}</b><Facts items={nextMissionFacts(next, !phone)} /></span>
        <span className="ac"><LinkButton kind="b2" icon="description" label="Read the WARNO" to={`${path}/warno`} /><LinkButton kind="b1" icon="arrow_forward" label="Open mission" to={path} /></span>
    </div>;
}

function CampaignDetail({ campaign, operations, missions }: { campaign: Campaign; operations: Operation[]; missions: MissionSummary[] }) {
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
            {campaign.summary ? <BriefView key={campaign.id} value={campaign.summary} label="Campaign brief" /> : <div className="prose emp">No brief</div>}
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
