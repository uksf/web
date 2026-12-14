import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Pill } from '../../../ops-missions-bits';
import { campaignPath, campaignsPath, missionPath, operationPath, useCampaign, useCampaignMissions, useMission, useMissions, useOperation, useOperations, type Place } from './data';
import { missionSpan, missionStatus, nextMission, operationStatus, plural, when } from './format';

export function useDismiss(open: boolean, close: () => void, inside: RefObject<HTMLElement | null>) {
    const latest = useRef(close);
    latest.current = close;
    useEffect(() => {
        if (!open) return;
        const key = (event: KeyboardEvent) => { if (event.key === 'Escape') latest.current(); };
        const pointer = (event: PointerEvent) => { if (inside.current && !inside.current.contains(event.target as Node)) latest.current(); };
        document.addEventListener('keydown', key);
        document.addEventListener('pointerdown', pointer);
        return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', pointer); };
    }, [open, inside]);
}

type Open = 'operation' | 'mission' | null;

function Crumb({ label, value, empty, to }: { label: string; value: string; empty?: boolean; to: string }) {
    return <Link className={empty ? 'pk ph' : 'pk'} to={to}><span><small>{label}</small><b>{value}</b></span><Icon name="expand_more" /></Link>;
}

function OperationMenu({ campaignId, operationId, left, onPick }: { campaignId: string; operationId?: string; left: number; onPick: () => void }) {
    const campaign = useCampaign(campaignId);
    const operations = useOperations(campaignId).data ?? [];
    const missions = useCampaignMissions(campaignId).data ?? [];
    const detail = (id: string) => {
        const own = missions.filter(dto => dto.mission.operationId === id);
        return own.length ? `${missionSpan(own)} · ${plural(own.length, 'mission')}` : 'No missions';
    };
    return <div className="menu" style={{ left }} role="menu" aria-label="Operations">
        <Link className="al" to={campaignPath(campaignId)} role="menuitem" onClick={onPick}><Icon name="view_list" /><b>All operations</b><Icon name="chevron_right" className="r" /></Link>
        <hr />
        <span className="k">{`${campaign.data?.name ?? 'Campaign'} operations`}</span>
        {operations.length ? [...operations].reverse().map(operation => <Link className={operation.id === operationId ? 'on' : ''} to={operationPath(campaignId, operation.id)} role="menuitem" key={operation.id} onClick={onPick}><b>{operation.title}</b><small>{detail(operation.id)}</small><Pill status={operationStatus(operation.status)} /></Link>) : <span className="k">No operations yet</span>}
    </div>;
}

function MissionMenu({ campaignId, operationId, missionId, left, onPick }: { campaignId: string; operationId: string; missionId?: string; left: number; onPick: () => void }) {
    const operation = useOperation(campaignId, operationId);
    const missions = [...(useMissions(campaignId, operationId).data ?? [])].sort((a, b) => Date.parse(b.mission.scheduledTime) - Date.parse(a.mission.scheduledTime));
    const next = nextMission(missions);
    return <div className="menu" style={{ left }} role="menu" aria-label="Missions">
        <Link className="al" to={operationPath(campaignId, operationId)} role="menuitem" onClick={onPick}><Icon name="view_list" /><b>All missions</b><Icon name="chevron_right" className="r" /></Link>
        <hr />
        <span className="k">{`${operation.data?.title ?? 'Operation'} missions`}</span>
        {missions.length ? missions.map(dto => { const state = missionStatus(dto, next); return <Link className={dto.mission.id === missionId ? 'on' : ''} to={missionPath(campaignId, operationId, dto.mission.id)} role="menuitem" key={dto.mission.id} onClick={onPick}><b>{dto.mission.title}</b><small>{when(dto.mission.scheduledTime)}</small><Pill status={state.tone ?? state.status} /></Link>; }) : <span className="k">No missions yet</span>}
    </div>;
}

export function Pickers({ place, missionLabel, operationLabel, children }: { place: Place; missionLabel?: string; operationLabel?: string; children?: ReactNode }) {
    const { campaignId, operationId, missionId } = place;
    const campaign = useCampaign(campaignId);
    const operation = useOperation(campaignId, operationId);
    const mission = useMission(campaignId, operationId, missionId);
    const [open, setOpen] = useState<Open>(null);
    const [left, setLeft] = useState(0);
    const bar = useRef<HTMLDivElement>(null);
    useDismiss(open !== null, () => setOpen(null), bar);
    const toggle = (which: Open) => (event?: { currentTarget: HTMLElement }) => {
        if (event) setLeft(event.currentTarget.offsetLeft);
        setOpen(open === which ? null : which);
    };
    return <div className="nav" ref={bar}>
        <Crumb label="Campaign" value={campaign.data?.name ?? '…'} to={campaignsPath} />
        <Icon name="chevron_right" className="sep" />
        <button type="button" className={['pk', operationId ? '' : 'ph', open === 'operation' ? 'open' : ''].filter(Boolean).join(' ')} aria-expanded={open === 'operation'} aria-haspopup="menu" onClick={event => toggle('operation')(event)}><span><small>Operation</small><b>{operationLabel ?? operation.data?.title ?? 'All operations'}</b></span><Icon name="expand_more" /></button>
        {operationId ? <><Icon name="chevron_right" className="sep" /><button type="button" className={['pk', missionId ? '' : 'ph', open === 'mission' ? 'open' : ''].filter(Boolean).join(' ')} aria-expanded={open === 'mission'} aria-haspopup="menu" onClick={event => toggle('mission')(event)}><span><small>Mission</small><b>{missionLabel ?? mission.data?.mission.title ?? 'All missions'}</b></span><Icon name="expand_more" /></button></> : null}
        {children}
        {open === 'operation' ? <OperationMenu campaignId={campaignId} operationId={operationId} left={left} onPick={() => setOpen(null)} /> : null}
        {open === 'mission' && operationId ? <MissionMenu campaignId={campaignId} operationId={operationId} missionId={missionId} left={left} onPick={() => setOpen(null)} /> : null}
    </div>;
}

export function AllCampaignsBar({ children }: { children?: ReactNode }) {
    return <div className="nav"><Crumb label="Campaign" value="All campaigns" empty to={campaignsPath} />{children}</div>;
}

