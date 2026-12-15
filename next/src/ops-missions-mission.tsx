import type { CSSProperties, ReactNode } from 'react';
import { ButtonLink, CampaignBody, Facts, Icon, PickerBar, Pill, Section, StateCard, type Status } from './ops-missions-bits';
import { IntelList } from './ops-missions-campaigns';
import type { IntelRow } from './ops-missions-fixture';
import { operationCrumbs, PickerMenus, type OpenPicker } from './ops-missions-operation';
import type { WarnoBlock } from './ops-missions-warno';

export type MissionPage = { name: string; status: Status; tone?: Status; when: string; server: string; map: string; file?: string; timing?: [string, string]; played?: boolean; updated?: string; warno?: WarnoBlock[]; intel: IntelRow[] };

const toc = ['1. Situation', '2. Mission', '3. Execution', '4. Service support', '5. Command and signal', 'Intel'];
const missingFile: CSSProperties = { color: '#e06c5a' };

export function Warno({ blocks }: { blocks: WarnoBlock[] }) {
    return <div className="wd">{blocks.map(([tag, body], index) => {
        if (tag === 'ul') return <ul key={index}>{(body as string[]).map(item => <li key={item}>{item}</li>)}</ul>;
        if (tag === 'map') return <div className="wmap" key={index}>{body}</div>;
        if (tag === 'table') {
            const [head, ...rows] = body as string[][];
            return <table key={index}><thead><tr>{head.map(cell => <th key={cell}>{cell}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row[0]}>{row.map(cell => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table>;
        }
        const Tag = tag;
        return <Tag key={index}>{body as string}</Tag>;
    })}</div>;
}

function MissionActions({ mission }: { mission: MissionPage }) {
    const edit = <ButtonLink kind="b2" icon="edit" label="Edit" href="Ops-24-Edit-mission.dc.html" />;
    if (mission.played) return <>{edit}<ButtonLink kind="b1" icon="article" label="Open the AAR" href="Ops-11-AAR.dc.html" /></>;
    const off = !mission.file;
    return <>{edit}<a className="b3" href="Ops-44-Mission-delete.dc.html" aria-label="Delete mission"><Icon name="delete_outline" className="dlx" /></a><button type="button" className={off ? 'b1 off' : 'b1'} title={off ? 'Add the mission file before launching' : undefined} disabled={off}><Icon name="play_arrow" />Launch now</button></>;
}

export function MissionDetail({ mission, open, dialog }: { mission: MissionPage; open?: OpenPicker; dialog?: ReactNode }) {
    const facts: [string, string, CSSProperties?][] = [['event', mission.when], ['dns', mission.server], ['map', mission.map]];
    if (mission.file) facts.push(['description', mission.file]); else facts.push(['warning', 'No mission file', missingFile]);
    if (mission.timing) facts.push(mission.timing);
    return (
        <CampaignBody dialog={dialog}>
            <PickerBar crumbs={operationCrumbs('Iron Wake', mission.name, open)} after={<PickerMenus open={open} />} />
            <div className="pn trd full">
                <div className="ch"><b className="h2x">{mission.name}</b><Pill status={mission.status} tone={mission.tone} /><span className="f" /><MissionActions mission={mission} /></div>
                <Facts items={facts} />
                {mission.warno
                    ? <>
                        <div className="tocw"><nav className="toc"><b>On this page</b>{toc.map((item, index) => <a className={index ? '' : 'on'} key={item}>{item}</a>)}</nav></div>
                        <Section title="WARNO"><small>{mission.updated}</small><span className="f" /><a className="lk2" href="Ops-25-WARNO-edit.dc.html"><Icon name="edit" />Edit WARNO</a></Section>
                        <Warno blocks={mission.warno} />
                    </>
                    : <>
                        <Section title="WARNO" />
                        <StateCard icon="description" title="No WARNO yet" detail="Write the WARNO so members can read it before the mission" action={<ButtonLink kind="b1" icon="edit" label="Write the WARNO" href="Ops-25-WARNO-edit.dc.html" />} />
                    </>}
                <Section title="Intel"><span className="f" /><a className="lk2" href="Ops-10-New-intel.dc.html"><Icon name="add" />Add intel</a></Section>
                <IntelList items={mission.intel} />
            </div>
        </CampaignBody>
    );
}
