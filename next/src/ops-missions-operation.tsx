import type { CSSProperties, ReactNode } from 'react';
import { ButtonLink, CampaignBody, Facts, Icon, Pager, PickerBar, PickerMenu, Pill, Section } from './ops-missions-bits';
import { IntelList } from './ops-missions-campaigns';
import { missionMenu, operationMenu, type MissionCard, type Operation } from './ops-missions-fixture';

const missingFile: CSSProperties = { color: '#e06c5a' };

export function LaunchButton({ off = false }: { off?: boolean }) {
    return <button type="button" className={off ? 'b1 sm off' : 'b1 sm'} title={off ? 'Add the mission file before launching' : undefined} disabled={off}><Icon name="play_arrow" />Launch</button>;
}

export function MissionTile({ mission }: { mission: MissionCard }) {
    const played = mission.status === 'Complete';
    return (
        <div className={mission.status === 'Next' ? 'pn mc nn' : 'pn mc'}>
            <div className="h"><b>{mission.name}</b><Pill status={mission.status} /></div>
            <Facts items={[['event', mission.when], ['map', mission.map], mission.server ? ['dns', mission.server] : ['warning', 'No mission file', missingFile]]} />
            {mission.brief ? <p>{mission.brief}</p> : <p className="emp">No WARNO yet</p>}
            <div className="ft">
                {played
                    ? <ButtonLink kind="b2" small icon="article" label="AAR" href="Ops-37-Mission-played.dc.html" />
                    : <><ButtonLink kind="b2" small icon="description" label="WARNO" href="Ops-08-Mission.dc.html" /><span className="f" />{mission.server ? <span className="mu2" title="Launches by itself at 19:00"><Icon name="schedule" /></span> : null}<LaunchButton off={!mission.server} /></>}
            </div>
        </div>
    );
}

export type OpenPicker = 'operation' | 'mission';

export function operationCrumbs(operation: string, mission?: string, open?: OpenPicker) {
    return [
        { label: 'Campaign', value: 'Kestrel Ridge', href: 'Ops-02-Campaign.dc.html' },
        { label: 'Operation', value: operation, href: 'Ops-41-Operation-menu.dc.html', open: open === 'operation' },
        { label: 'Mission', value: mission ?? 'All missions', href: 'Ops-42-Mission-menu.dc.html', empty: !mission, open: open === 'mission' },
    ];
}

export function PickerMenus({ open }: { open?: OpenPicker }) {
    if (open === 'operation') return <PickerMenu left={186} all="All operations" allHref="Ops-01-Campaigns.dc.html" heading="Kestrel Ridge operations" items={operationMenu} />;
    if (open === 'mission') return <PickerMenu left={372} all="All missions" allHref="Ops-05-Operation.dc.html" heading="Iron Wake missions" items={missionMenu} />;
    return null;
}

export function OperationDetail({ operation, picker }: { operation: Operation; picker?: ReactNode }) {
    return (
        <CampaignBody>
            <PickerBar crumbs={operationCrumbs(operation.name)} after={picker} />
            <div className="pn trd">
                <div className="ch"><b className="h2x">{operation.name}</b><Pill status={operation.status} /><span className="f" /><ButtonLink kind="b2" icon="edit" label="Edit" href="Ops-07-Edit-operation.dc.html" /><ButtonLink kind="b1" icon="add" label="New mission" href="Ops-23-New-mission.dc.html" /></div>
                <Facts items={[['date_range', operation.dates], ['flag', operation.count], ['task_alt', operation.summary]]} />
                <Section title="Brief" />
                <div className="prose">{operation.brief}</div>
                <Section title="Missions"><Pager range={operation.range} /></Section>
                <div className="galw"><div className="gal">{operation.missions.map(mission => <MissionTile mission={mission} key={mission.name} />)}</div></div>
                <Section title="Operation intel"><span className="f" /><a className="lk2" href="Ops-10-New-intel.dc.html"><Icon name="add" />Add intel</a></Section>
                <IntelList items={operation.intel} />
            </div>
        </CampaignBody>
    );
}
