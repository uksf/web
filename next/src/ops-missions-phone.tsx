import { useState, type CSSProperties, type ReactNode } from 'react';
import { ButtonLink, Icon, Pill, type Status } from './ops-missions-bits';
import type { Campaign, IntelRow, MissionCard, Operation, OperationCard } from './ops-missions-fixture';
import { LaunchButton } from './ops-missions-operation';
import { Warno, type MissionPage } from './ops-missions-mission';
import { Last, MapTag, pressKeys, type FilesView } from './ops-missions-files';
import type { MissionFile } from './ops-missions-files-fixture';
import type { IntelPage } from './ops-missions-intel';

export type PhonePick = { label: string; value: string; empty?: boolean; full?: boolean; href?: string };

const nextActions: CSSProperties = { marginTop: 4 };
const missingFile: CSSProperties = { color: '#e06c5a' };

export function PhoneFacts({ items }: { items: [string, string][] }) {
    return <div className="qf">{items.map(([icon, text]) => <span key={icon + text}><Icon name={icon} />{text}</span>)}</div>;
}

export function PhonePickers({ picks }: { picks: PhonePick[] }) {
    return <div className="qpk">{picks.map(pick => {
        const className = [pick.full ? 'full' : '', pick.empty ? 'ph' : ''].filter(Boolean).join(' ');
        const body = <><span><small>{pick.label}</small><b>{pick.value}</b></span><Icon name="expand_more" /></>;
        return pick.href ? <a className={className} href={pick.href} key={pick.label}>{body}</a> : <button type="button" className={className} aria-haspopup="menu" key={pick.label}>{body}</button>;
    })}</div>;
}

export function PhoneTitle({ name, status, tone }: { name: string; status?: Status; tone?: Status }) {
    return <div className="qt"><b>{name}</b>{status ? <Pill status={status} tone={tone} /> : null}</div>;
}

export function PhoneHead({ title, children }: { title: string; children?: ReactNode }) {
    return <div className="qh"><h4>{title}</h4><span className="f" />{children}</div>;
}

export function PhoneNext({ mission, operation, facts, href }: { mission: string; operation: string; facts: [string, string][]; href: string }) {
    return (
        <div className="qp qn">
            <span className="qlab">{`Next mission · ${operation}`}</span>
            <PhoneTitle name={mission} />
            <PhoneFacts items={facts} />
            <div className="qa" style={nextActions}><ButtonLink kind="b2" icon="description" label="Read the WARNO" href={href} /><ButtonLink kind="b1" icon="arrow_forward" label="Open mission" href={href} /></div>
        </div>
    );
}

export function PhoneBrief({ text }: { text: string }) {
    return <div className="qg"><PhoneHead title="Brief" /><p className="qx">{text}</p><button type="button" className="qm">Read the whole brief</button></div>;
}

export function PhoneIntel({ title, items, addHref }: { title: string; items: IntelRow[]; addHref?: string }) {
    return (
        <div className="qg">
            <PhoneHead title={title}>{addHref ? <a className="lk2" href={addHref}><Icon name="add" />Add intel</a> : null}</PhoneHead>
            <div className="qil">{items.map(item => <a href="Mobile-130-Phone-Intel.dc.html" key={item.title}><Icon name="menu_book" /><span><b>{item.title}</b><small>{item.added}</small></span><Icon name="chevron_right" className="c" /></a>)}</div>
        </div>
    );
}

function OperationSlide({ operation }: { operation: OperationCard }) {
    return (
        <div className={operation.current ? 'qc cur' : 'qc'}>
            <div className="h"><b>{operation.name}</b><Pill status={operation.status} /></div>
            <PhoneFacts items={[['date_range', operation.dates]]} />
            <p>{operation.brief}</p>
            {operation.missions.length
                ? <><div className="sum">{operation.summary ?? `${operation.missions.length} to come`}</div><ul>{operation.missions.map(mission => <li key={mission.name}><Icon name={mission.played ? 'check_circle' : 'radio_button_unchecked'} className={mission.played ? undefined : 'o'} />{mission.name}<small>{mission.date}</small></li>)}</ul></>
                : <p className="qnone eic"><Icon name="description" />No missions yet</p>}
            <div className="ft r"><ButtonLink kind="b2" small icon="chevron_right" after label="Open operation" href="Mobile-18-Phone-Operation.dc.html" /></div>
        </div>
    );
}

export function PhoneGallery({ count, offset, active, children }: { count: number; offset: number; active: number; children: ReactNode }) {
    return <>
        <div className="qgal"><div className="qtr" style={{ transform: `translateX(-${offset}px)` }}>{children}</div></div>
        <div className="qdots">{Array.from({ length: count }, (_, index) => <i className={index === active ? 'on' : ''} key={index} />)}</div>
    </>;
}

export function PhoneCampaign({ campaign }: { campaign: Campaign }) {
    const current = campaign.operations.findIndex(operation => operation.current);
    return (
        <div className="qo">
            <PhonePickers picks={[{ label: 'Campaign', value: campaign.name }, { label: 'Operation', value: 'All operations', empty: true }]} />
            <PhoneNext mission="Iron Wake 3" operation="Iron Wake" facts={[['event', 'Sat 12 Dec, 19:00 · in 2 days'], ['schedule', 'Launches by itself at 19:00']]} href="Mobile-86-Phone-Mission.dc.html" />
            <div className="qp">
                <div className="qg"><PhoneTitle name={campaign.name} status={campaign.status} /><PhoneFacts items={[['public', campaign.map], ['date_range', campaign.dates], ['flag', campaign.counts]]} /></div>
                <div className="qa"><ButtonLink kind="b2" icon="edit" label="Edit" href="Ops-21-Edit-campaign.dc.html" /><ButtonLink kind="b1" icon="add" label="New operation" href="Ops-22-New-operation.dc.html" /></div>
                <PhoneBrief text={campaign.brief} />
                <div className="qg">
                    <PhoneHead title="Operations"><small>{`3 of ${campaign.operations.length}`}</small></PhoneHead>
                    <PhoneGallery count={campaign.operations.length} offset={553} active={current}>{campaign.operations.map(operation => <OperationSlide operation={operation} key={operation.name} />)}</PhoneGallery>
                </div>
                <PhoneIntel title="Campaign intel" items={campaign.intel} addHref="Ops-10-New-intel.dc.html" />
            </div>
        </div>
    );
}

function MissionSlide({ mission }: { mission: MissionCard }) {
    const played = mission.status === 'Complete';
    return (
        <div className={mission.status === 'Next' ? 'qc cur' : 'qc'}>
            <div className="h"><b>{mission.name}</b><Pill status={mission.status} /></div>
            <div className="qf"><span><Icon name="event" />{mission.when}</span>{mission.server ? <span><Icon name="dns" />{mission.server}</span> : <span style={missingFile}><Icon name="warning" />No mission file</span>}</div>
            {mission.brief ? <p>{mission.brief}</p> : <p className="qnone">No WARNO yet</p>}
            <div className="ft">
                {played
                    ? <ButtonLink kind="b2" small icon="article" label="AAR" href="Ops-11-AAR.dc.html" />
                    : <><ButtonLink kind="b2" small icon="description" label="WARNO" href="Mobile-86-Phone-Mission.dc.html" /><span className="f" />{mission.server ? <span className="ic" title="Launches by itself at 19:00"><Icon name="schedule" /></span> : null}<LaunchButton off={!mission.server} /></>}
            </div>
        </div>
    );
}

export function PhoneOperation({ operation }: { operation: Operation }) {
    return (
        <div className="qo">
            <PhonePickers picks={[{ label: 'Campaign', value: 'Kestrel Ridge' }, { label: 'Operation', value: operation.name, href: 'Mobile-18-Phone-Operation.dc.html' }, { label: 'Mission', value: 'All missions', full: true, empty: true }]} />
            <div className="qp">
                <div className="qg"><PhoneTitle name={operation.name} status={operation.status} /><PhoneFacts items={[['date_range', operation.dates], ['task_alt', operation.summary]]} /></div>
                <div className="qa"><ButtonLink kind="b2" icon="edit" label="Edit" href="Ops-07-Edit-operation.dc.html" /><ButtonLink kind="b1" icon="add" label="New mission" href="Ops-23-New-mission.dc.html" /></div>
                <PhoneBrief text={operation.brief} />
                <div className="qg">
                    <PhoneHead title="Missions"><small>{`3 of ${operation.missions.length}`}</small></PhoneHead>
                    <PhoneGallery count={operation.missions.length} offset={553} active={2}>{operation.missions.map(mission => <MissionSlide mission={mission} key={mission.name} />)}</PhoneGallery>
                </div>
                <PhoneIntel title="Operation intel" items={operation.intel} />
            </div>
        </div>
    );
}

export function PhoneMission({ mission, when, where, updated }: { mission: MissionPage; when: string; where: string; updated: string }) {
    const facts: [string, string][] = [['event', when], ['dns', where]];
    if (mission.file) facts.push(['description', mission.file]);
    if (mission.timing) facts.push(mission.timing);
    return (
        <div className="qo">
            <PhonePickers picks={[{ label: 'Campaign', value: 'Kestrel Ridge' }, { label: 'Operation', value: 'Iron Wake', href: 'Mobile-18-Phone-Operation.dc.html' }, { label: 'Mission', value: mission.name, full: true }]} />
            <div className="qp">
                <div className="qg"><PhoneTitle name={mission.name} status={mission.status} tone={mission.tone} /><PhoneFacts items={facts} /></div>
                <div className="qa three"><ButtonLink kind="b2" icon="edit" label="Edit" href="Mobile-87-Phone-Mission-edit.dc.html" /><a className="b3" href="Ops-44-Mission-delete.dc.html" aria-label="Delete mission"><Icon name="delete_outline" className="dlx" /></a><button type="button" className="b1"><Icon name="play_arrow" />Launch now</button></div>
                <div className="qg"><PhoneHead title="WARNO"><small>{updated}</small></PhoneHead><Warno blocks={mission.warno ?? []} /></div>
                <PhoneIntel title="Intel" items={mission.intel} />
            </div>
        </div>
    );
}

const dayAndMonth = (date: string) => date.split(' ').slice(0, 2).join(' ');

const intelActions: CSSProperties = { gridTemplateColumns: '1fr 1fr 44px' };

export function PhoneIntelPage({ intel }: { intel: IntelPage }) {
    return (
        <div className="qo">
            <PhonePickers picks={[{ label: 'Campaign', value: 'Kestrel Ridge' }, { label: 'Operation', value: 'Iron Wake', href: 'Mobile-18-Phone-Operation.dc.html' }, { label: 'Mission', value: intel.mission, full: true }]} />
            <div className="qp">
                <div className="qg"><PhoneTitle name={intel.title} /><PhoneFacts items={[['menu_book', `Intel for ${intel.mission}`], ['event', intel.added]]} /></div>
                <div className="qa" style={intelActions}><ButtonLink kind="b2" icon="arrow_back" label="Back" href="Mobile-86-Phone-Mission.dc.html" /><ButtonLink kind="b2" icon="edit" label="Edit" href="Ops-49-Edit-intel.dc.html" /><a className="b3" href="Ops-48-Intel-delete.dc.html" aria-label="Delete intel page"><Icon name="delete_outline" className="dlx" /></a></div>
                <div className="qg"><Warno blocks={intel.body} /></div>
            </div>
        </div>
    );
}

export function PhoneMissionFiles({ files, counts, onView }: { files: MissionFile[]; counts: [number, number]; onView?: (view: FilesView) => void }) {
    const [view, setView] = useState<FilesView>({});
    const set = (next: FilesView) => { const merged = { ...view, ...next }; setView(merged); onView?.(merged); };
    const segment = (archived: boolean, label: string, count: number) => <span className={!!view.archived === archived ? 'on' : ''} role="radio" aria-checked={!!view.archived === archived} tabIndex={!!view.archived === archived ? 0 : -1} onClick={() => set({ archived })} onKeyDown={pressKeys(() => set({ archived }))}>{label} <small>{count}</small></span>;
    return (
        <div className="qo">
            <div className="qm3">
                <div className="inp3"><Icon name="search" /><input className={view.filter ? 'val' : undefined} placeholder="Filter by mission or map" aria-label="Filter by mission or map" value={view.filter ?? ''} onChange={event => set({ filter: event.target.value })} /></div>
                <div className="row3">
                    <span className="seg3" role="radiogroup" aria-label="Mission files">{segment(false, 'Active', counts[0])}{segment(true, 'Archived', counts[1])}</span>
                    <span className="f" />
                    <button type="button" className="b1"><Icon name="upload" />Upload</button>
                </div>
                <div className="ml3">{files.map(file => (
                <div className="mr3" key={file.name}>
                    <div><b>{file.name}</b><span className="mm3"><MapTag map={file.map} colour={file.colour} /><span>{`${dayAndMonth(file.uploaded)} · ${file.size}`}</span></span><Last last={file.last} /></div>
                    <button type="button" className="ib3" aria-haspopup="menu" aria-label={`Actions for ${file.name}`}><Icon name="more_vert" /></button>
                </div>
            ))}</div>
            </div>
        </div>
    );
}
