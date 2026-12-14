import type { ReactNode } from 'react';
import { ButtonLink, CampaignBody, Facts, Icon, Pager, PickerBar, Pill, Section, StateCard } from './ops-missions-bits';
import { campaignRows, type Campaign, type IntelRow, type OperationCard } from './ops-missions-fixture';

const allCampaigns = { label: 'Campaign', value: 'All campaigns', empty: true };

export function CampaignList() {
    return (
        <CampaignBody>
            <PickerBar crumbs={[allCampaigns]}><span className="f" /><ButtonLink kind="b1" icon="add" label="New campaign" href="Ops-04-New-campaign.dc.html" /></PickerBar>
            {campaignRows.map(({ group, rows }) => [
                <Section title={group} key={`h${group}`} />,
                <div className="pn" key={group}>{rows.map(row => <a className="cl" href={row.href} key={row.name}><span className="n"><b>{row.name}</b><small>{row.map}</small></span><span><Pill status={row.status} /></span><span className="mu2">{row.dates}</span><span className="mu2">{row.summary}</span><Icon name="chevron_right" /></a>)}</div>,
            ])}
        </CampaignBody>
    );
}

export function CampaignsEmpty({ missing = false }: { missing?: boolean }) {
    return (
        <CampaignBody>
            <PickerBar crumbs={[allCampaigns]} />
            {missing
                ? <StateCard icon="search_off" title="Campaign not found" detail="The campaign may have been deleted, or the link is wrong" action={<ButtonLink kind="b2" icon="arrow_back" label="All campaigns" href="Ops-02-Campaign.dc.html" />} />
                : <StateCard icon="public" title="No campaigns yet" detail="Create a campaign, then add its operations and missions" action={<ButtonLink kind="b1" icon="add" label="New campaign" href="Ops-04-New-campaign.dc.html" />} />}
        </CampaignBody>
    );
}

export function OperationTile({ operation }: { operation: OperationCard }) {
    return (
        <div className={operation.current ? 'pn oc cur' : 'pn oc'}>
            <div className="h"><b>{operation.name}</b><Pill status={operation.status} /></div>
            <Facts items={[['date_range', operation.dates]]} style={{ fontSize: 13 }} />
            <p>{operation.brief}</p>
            {operation.missions.length ? <><div className="sum">{operation.summary}</div><ul>{operation.missions.map(mission => <li key={mission.name}><Icon name={mission.played ? 'check_circle' : 'radio_button_unchecked'} className={mission.played ? undefined : 'o'} />{mission.name}<small>{mission.date}</small></li>)}</ul></> : <div className="emp eic"><Icon name="description" />No missions yet</div>}
            <div className="ft"><ButtonLink kind="b2" small after icon="chevron_right" label="Open operation" href="Ops-05-Operation.dc.html" /></div>
        </div>
    );
}

export function IntelList({ items }: { items: IntelRow[] }) {
    return <div className="pn ilist">{items.map(item => <a href="Ops-26-Intel.dc.html" key={item.title}><Icon name="menu_book" /><span>{item.title}<small>{item.added}</small></span>{item.tag ? <span className="tg">{item.tag}</span> : null}</a>)}</div>;
}

export function NextMission() {
    return (
        <div className="pn nxl">
            <span><span className="k2">Next mission · Kestrel Ridge › Iron Wake</span><b className="t">Iron Wake 3</b><Facts items={[['event', 'Sat 12 Dec, 19:00 · in 2 days'], ['map', 'Chernarus'], ['schedule', 'Launches by itself at 19:00']]} /></span>
            <span className="ac"><ButtonLink kind="b2" icon="description" label="Read the WARNO" href="Ops-08-Mission.dc.html" /><ButtonLink kind="b1" icon="arrow_forward" label="Open mission" href="Ops-08-Mission.dc.html" /></span>
        </div>
    );
}

export function CampaignDetail({ campaign, editable, lead }: { campaign: Campaign; editable: boolean; lead?: ReactNode }) {
    return (
        <CampaignBody>
            <PickerBar crumbs={[{ label: 'Campaign', value: campaign.name, href: 'Ops-02-Campaign.dc.html' }, { label: 'Operation', value: 'All operations', href: 'Ops-41-Operation-menu.dc.html', empty: true }]} />
            {lead}
            <div className="pn trd">
                <div className="ch"><b className="h2x">{campaign.name}</b><Pill status={campaign.status} />{editable ? <><span className="f" /><ButtonLink kind="b2" icon="edit" label="Edit" href="Ops-21-Edit-campaign.dc.html" /><ButtonLink kind="b1" icon="add" label="New operation" href="Ops-22-New-operation.dc.html" /></> : null}</div>
                <Facts items={[['public', campaign.map], ['date_range', campaign.dates], ['flag', campaign.counts]]} />
                <Section title="Brief" />
                <div className="prose">{campaign.brief}</div>
                <Section title="Operations"><Pager range={campaign.range} /></Section>
                <div className="galw"><div className="gal">{campaign.operations.map(operation => <OperationTile operation={operation} key={operation.name} />)}</div></div>
                <Section title="Campaign intel">{editable ? <><span className="f" /><a className="lk2" href="Ops-10-New-intel.dc.html"><Icon name="add" />Add intel</a></> : null}</Section>
                <IntelList items={campaign.intel} />
            </div>
        </CampaignBody>
    );
}
