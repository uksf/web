import { useState, type ReactNode } from 'react';
import { useDismiss } from '../../../ui/use-dismiss';
import { Link } from 'react-router-dom';
import { Icon, Pill } from '../../../ops-missions-bits';
import { campaignPath, campaignsPath, missionPath, operationPath, useCampaign, useCampaignMissions, useCampaigns, useMission, useMissions, useOperation, useOperations, type Place } from './data';
import { campaignDates, campaignStatus, missionSpan, missionStatus, nextMission, operationStatus, plural, when } from './format';

type Open = 'campaign' | 'operation' | 'mission' | null;

function CampaignMenu({ campaignId, onPick }: { campaignId?: string; onPick: () => void }) {
    const campaigns = [...(useCampaigns().data ?? [])].sort((a, b) => Date.parse(b.start ?? '') - Date.parse(a.start ?? '') || 0);
    return <div className="menu" style={{ left: 0 }} role="menu" aria-label="Campaigns">
        {campaignId ? <><Link className="al" to={campaignsPath} role="menuitem" onClick={onPick}><Icon name="view_list" /><b>All campaigns</b><Icon name="chevron_right" className="r" /></Link><hr /></> : null}
        <span className="k">Go to a campaign</span>
        {campaigns.map(campaign => <Link className={campaign.id === campaignId ? 'on' : ''} to={campaignPath(campaign.id)} role="menuitem" key={campaign.id} onClick={onPick}>
            <b>{campaign.name}</b><small>{campaignDates(campaign)}</small><Pill status={campaignStatus(campaign.status)} /></Link>)}
    </div>;
}

function CampaignTrigger({ value, empty = false, open, onToggle }: { value: string; empty?: boolean; open: boolean; onToggle: () => void }) {
    return <button type="button" className={['pk', empty ? 'ph' : '', open ? 'open' : ''].filter(Boolean).join(' ')} aria-expanded={open} aria-haspopup="menu" onClick={onToggle}>
        <span><small>Campaign</small><b>{value}</b></span><Icon name="expand_more" /></button>;
}

function OperationMenu({ campaignId, operationId, left, onPick }: { campaignId: string; operationId?: string; left: number; onPick: () => void }) {
    const campaign = useCampaign(campaignId);
    const operations = useOperations(campaignId).data ?? [];
    const missions = useCampaignMissions(campaignId).data ?? [];
    const detail = (id: string) => {
        const own = missions.filter(dto => dto.mission.operationId === id);
        return own.length ? `${missionSpan(own)} · ${plural(own.length, 'mission')}` : 'No missions';
    };
    return <div className="menu" style={{ left: `max(0px, min(${left}px, 100% - 380px))` }} role="menu" aria-label="Operations">
        <Link className="al" to={campaignPath(campaignId)} role="menuitem" onClick={onPick}><Icon name="view_list" /><b>All operations</b><Icon name="chevron_right" className="r" /></Link>
        <hr />
        <span className="k">{`${campaign.data?.name ?? 'Campaign'} operations`}</span>
        {operations.length ? [...operations].reverse().map(operation => <Link className={operation.id === operationId ? 'on' : ''} to={operationPath(campaignId, operation.id)}
            role="menuitem" key={operation.id} onClick={onPick}>
            <b>{operation.title}</b><small>{detail(operation.id)}</small><Pill status={operationStatus(operation.status)} /></Link>)
            : <span className="k">No operations yet</span>}
    </div>;
}

function MissionMenu({ campaignId, operationId, missionId, left, onPick }: { campaignId: string; operationId: string; missionId?: string; left: number; onPick: () => void }) {
    const operation = useOperation(campaignId, operationId);
    const missions = [...(useMissions(campaignId, operationId).data ?? [])].sort((a, b) => Date.parse(b.mission.scheduledTime) - Date.parse(a.mission.scheduledTime));
    const next = nextMission(missions);
    return <div className="menu" style={{ left: `max(0px, min(${left}px, 100% - 380px))` }} role="menu" aria-label="Missions">
        <Link className="al" to={operationPath(campaignId, operationId)} role="menuitem" onClick={onPick}><Icon name="view_list" /><b>All missions</b><Icon name="chevron_right" className="r" /></Link>
        <hr />
        <span className="k">{`${operation.data?.title ?? 'Operation'} missions`}</span>
        {missions.length ? missions.map(dto => { const state = missionStatus(dto, next);
            return <Link className={dto.mission.id === missionId ? 'on' : ''} to={missionPath(campaignId, operationId, dto.mission.id)}
            role="menuitem" key={dto.mission.id} onClick={onPick}>
            <b>{dto.mission.title}</b><small>{when(dto.mission.scheduledTime)}</small><Pill status={state.tone ?? state.status} /></Link>; })
            : <span className="k">No missions yet</span>}
    </div>;
}

export function Pickers({ place, missionLabel, operationLabel, children }: { place: Place; missionLabel?: string; operationLabel?: string; children?: ReactNode }) {
    const { campaignId, operationId, missionId } = place;
    const campaign = useCampaign(campaignId);
    const operation = useOperation(campaignId, operationId);
    const mission = useMission(campaignId, operationId, missionId);
    const operations = useOperations(campaignId).data;
    const missions = useMissions(campaignId, operationId).data;
    const pickOperation = !!operationId || !!operations?.length;
    const pickMission = !!operationId && (!!missionId || !!missions?.length);
    const [open, setOpen] = useState<Open>(null);
    const [left, setLeft] = useState(0);
    if ((open === 'operation' && !pickOperation) || (open === 'mission' && !pickMission)) setOpen(null);
    const bar = useDismiss<HTMLDivElement>(open !== null, () => setOpen(null));
    const toggle = (which: Open) => (event?: { currentTarget: HTMLElement }) => {
        if (event) setLeft(event.currentTarget.offsetLeft);
        setOpen(open === which ? null : which);
    };
    return <div className="nav" ref={bar}>
        <CampaignTrigger value={campaign.data?.name ?? '…'} open={open === 'campaign'} onToggle={toggle('campaign')} />
        {pickOperation ? <><Icon name="chevron_right" className="sep" />
        <button type="button" className={['pk', operationId ? '' : 'ph', open === 'operation' ? 'open' : ''].filter(Boolean).join(' ')}
            aria-expanded={open === 'operation'} aria-haspopup="menu" onClick={event => toggle('operation')(event)}>
            <span><small>Operation</small><b>{operationLabel ?? operation.data?.title ?? 'All operations'}</b></span>
            <Icon name="expand_more" /></button></> : null}
        {pickMission ? <><Icon name="chevron_right" className="sep" />
            <button type="button" className={['pk', missionId ? '' : 'ph', open === 'mission' ? 'open' : ''].filter(Boolean).join(' ')}
            aria-expanded={open === 'mission'} aria-haspopup="menu" onClick={event => toggle('mission')(event)}>
            <span><small>Mission</small><b>{missionLabel ?? mission.data?.mission.title ?? 'All missions'}</b></span>
            <Icon name="expand_more" /></button></> : null}
        {children}
        {open === 'campaign' ? <CampaignMenu campaignId={campaignId} onPick={() => setOpen(null)} /> : null}
        {pickOperation && open === 'operation' ? <OperationMenu campaignId={campaignId} operationId={operationId} left={left} onPick={() => setOpen(null)} /> : null}
        {pickMission && open === 'mission' ? <MissionMenu campaignId={campaignId} operationId={operationId} missionId={missionId} left={left} onPick={() => setOpen(null)} /> : null}
    </div>;
}

export function AllCampaignsBar({ children }: { children?: ReactNode }) {
    const campaigns = useCampaigns().data;
    const [open, setOpen] = useState(false);
    const bar = useDismiss<HTMLDivElement>(open, () => setOpen(false));
    return <div className="nav" ref={bar}>
        {campaigns?.length ? <CampaignTrigger value="All campaigns" empty open={open} onToggle={() => setOpen(!open)} />
            : <span className="pk ph"><span><small>Campaign</small><b>All campaigns</b></span></span>}
        {children}
        {open && campaigns?.length ? <CampaignMenu onPick={() => setOpen(false)} /> : null}
    </div>;
}

