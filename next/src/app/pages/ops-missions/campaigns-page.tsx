import { Link } from 'react-router-dom';
import { Icon, Pill, Section } from '../../../ops-missions-bits';
import { CampaignStatus, campaignPath, useCampaignMissions, useCampaigns, useCan, useOperations, type Campaign } from './data';
import { campaignDates, campaignMaps, campaignStatus, playedSummary, plural } from './format';
import { OpsLayout } from './ops-layout';
import { Body, LinkButton, StateCard } from './parts';
import { AllCampaignsBar } from './pickers';
import { queryState } from './states';

function byStart(campaigns: Campaign[], status: number, direction: 1 | -1) {
    const startOf = (campaign: Campaign) => campaign.start ? Date.parse(campaign.start) * direction : Number.MAX_VALUE;
    return campaigns.filter(campaign => campaign.status === status).sort((a, b) => startOf(a) - startOf(b));
}

function CampaignRow({ campaign }: { campaign: Campaign }) {
    const missions = useCampaignMissions(campaign.id).data ?? [];
    const operations = useOperations(campaign.id).data ?? [];
    const summary = campaign.status === CampaignStatus.Current ? playedSummary(missions) : `${plural(operations.length, 'operation')} · ${plural(missions.length, 'mission')}`;
    return <Link className="cl" to={campaignPath(campaign.id)}><span className="n"><b>{campaign.name}</b><small>{campaignMaps(missions) || 'No map yet'}</small></span>
        <span><Pill status={campaignStatus(campaign.status)} /></span><span className="mu2">{campaignDates(campaign)}</span>
        <span className="mu2">{summary}</span><Icon name="chevron_right" /></Link>;
}

export function CampaignsPage() {
    const query = useCampaigns();
    const can = useCan();
    const create = can.command ? <LinkButton kind="b1" icon="add" label="New campaign" to="/operations/campaigns/new" /> : null;
    const status = queryState([query], 'Campaigns failed to load');
    if (status || !query.data) return <OpsLayout tab="Campaigns" variant="c2" status={status} />;
    const content = () => {
        const groups = [['Current', byStart(query.data, CampaignStatus.Current, 1)], ['Upcoming', byStart(query.data, CampaignStatus.Upcoming, 1)], ['Past', byStart(query.data, CampaignStatus.Past, -1)]] as const;
        const shown = groups.filter(([, items]) => items.length);
        if (!shown.length) return <StateCard icon="public" title="No campaigns yet" detail={can.command ? 'Create a campaign, then add its operations and missions' : 'Command has not set up a campaign yet'} action={create ?? undefined} />;
        return shown.map(([title, items]) => [<Section title={title} key={`h${title}`} />, <div className="pn" key={title}>{items.map(campaign => <CampaignRow campaign={campaign} key={campaign.id} />)}</div>]);
    };
    return <OpsLayout tab="Campaigns" variant="c2">
        <Body>
            <AllCampaignsBar>{create && query.data.length ? <><span className="f" />{create}</> : null}</AllCampaignsBar>
            {content()}
        </Body>
    </OpsLayout>;
}
