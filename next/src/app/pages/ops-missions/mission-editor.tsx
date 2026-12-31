import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Facts, Icon, Pill, Section } from '../../../ops-missions-bits';
import { CheckField, SelectField } from '../../../ops-missions-form-bits';
import type { RichText } from '../../../ui/rich-text-editor';
import { useApiQuery } from '../../query';
import { MissionStatus, errorText, missionPath, operationPath, useCan, useIntel, useMission, useMissions, useSend, type CampaignMission, type GameServer, type MissionDto, type MissionFile, type Place } from './data';
import { clock, missionStatus, nextMission } from './format';
import { Brief, EditForm, Field, fromDateInput, toDateInput } from './form-parts';
import { missionFacts } from './mission-page';
import { OpsLayout } from './ops-layout';
import { Body, IntelList, LinkButton, StateCard } from './parts';
import { Pickers } from './pickers';
import { RichView, parseRichText, storeRichText } from './rich-view';
import { queryState } from './states';

export function nextSaturday(now = new Date()): Date {
    const london = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
    });
    const parts = Object.fromEntries(london.formatToParts(now).map(part => [part.type, part.value]));
    const today = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
    const saturday = today.getUTCDate() + (6 - today.getUTCDay() + 7) % 7;
    const atLondonSeven = (day: number) => {
        const utc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), day, 19);
        const hour = Number(london.formatToParts(new Date(utc)).find(part => part.type === 'hour')?.value);
        return new Date(utc - (hour - 19) * 3_600_000);
    };
    const candidate = atLondonSeven(saturday);
    return now >= candidate ? atLondonSeven(saturday + 7) : candidate;
}

function defaultServer(servers: GameServer[]): string {
    return (servers.find(server => server.name === 'Main Server') ?? servers.find(server => server.serverOption === 1) ?? servers[0])?.id ?? '';
}

function MissionForm({ place, mission }: { place: { campaignId: string; operationId: string }; mission?: CampaignMission }) {
    const { campaignId, operationId } = place;
    const navigate = useNavigate();
    const { send, pending } = useSend();
    const serverQuery = useApiQuery<{ servers: GameServer[] }>('/gameservers');
    const fileQuery = useApiQuery<MissionFile[]>('/missions');
    const servers = serverQuery.data?.servers ?? [];
    const files = fileQuery.data ?? [];
    const intel = useIntel({ campaignId, operationId, missionId: mission?.id ?? '' }).data ?? [];
    const start = mission?.scheduledTime ? new Date(mission.scheduledTime) : nextSaturday();
    const [title, setTitle] = useState(mission?.title ?? '');
    const [server, setServer] = useState(mission?.serverId ?? '');
    const [file, setFile] = useState(mission?.missionName ?? '');
    const [date, setDate] = useState(toDateInput(start.toISOString()));
    const [time, setTime] = useState(clock(start));
    const [auto, setAuto] = useState(mission?.autoLaunch ?? false);
    const [warno, setWarno] = useState<RichText | undefined>(mission?.warno ? parseRichText(mission.warno) : undefined);
    const [prose] = useState(!!warno);
    const [failed, setFailed] = useState('');
    const chosenServer = server || defaultServer(servers);
    const scheduledTime = fromDateInput(date, time);
    const back = mission ? missionPath(campaignId, operationId, mission.id) : operationPath(campaignId, operationId);
    const serverOptions = servers.map(item => ({ value: item.id, label: item.name }));
    const fileOptions = [{ value: '', label: 'No mission file yet' }, ...files.map(item => ({ value: item.path, label: `${item.name} · ${item.map}` }))];
    if (file && !files.some(item => item.path === file)) fileOptions.push({ value: file, label: `${file} (missing)` });
    const submit = () => {
        setFailed('');
        if (!scheduledTime) return;
        const body: CampaignMission = { ...(mission ?? { id: '', status: MissionStatus.Scheduled }),
            operationId, title: title.trim(), serverId: chosenServer, missionName: file,
            scheduledTime, autoLaunch: auto, warno: storeRichText(warno) };
        const request = mission ? send('PUT', `/campaigns/${campaignId}/operations/${operationId}/missions/${mission.id}`, body) : send('POST', `/campaigns/${campaignId}/operations/${operationId}/missions`, body);
        request.then(() => navigate(back), error => setFailed(errorText(error, 'Save failed')));
    };
    const choicesState = queryState([serverQuery, fileQuery], 'Mission editor choices failed to load', undefined, 'form');
    if (choicesState) return <Body>{choicesState}</Body>;
    return <Body flat>
        <Pickers place={{ campaignId, operationId, missionId: mission?.id }} missionLabel={mission ? undefined : 'New mission'} />
        <EditForm wide title={mission ? 'Editing mission' : 'New mission'} cancel={back} submit={mission ? 'Save' : 'Create'} off={!title.trim() || !scheduledTime} pending={pending} onSubmit={submit}>
            {failed ? <div data-feedback-secret className="err" role="alert">{failed}</div> : null}
            <div className="ef g2"><Field label="Title" value={title} onChange={setTitle} /><SelectField label="Server" options={serverOptions} value={chosenServer} placeholder="Choose a server" onChange={setServer} /></div>
            <div className="ef g3">
                <SelectField label="Mission file" options={fileOptions} value={file} placeholder="Choose a mission file" onChange={setFile} />
                <Field label="Date" type="date" value={date} onChange={setDate} />
                <Field label="Time" type="time" value={time} error={!time ? 'Enter a valid time' : undefined} onChange={setTime} /></div>
            <CheckField label="Launch by itself at the scheduled time" checked={auto} onChange={setAuto} />
            <Brief title="WARNO" label="WARNO" value={warno} prose={prose} placeholder="Write the WARNO, or add it later" onChange={setWarno} />
            {mission ? <><Section title="Intel"><span className="f" /><Link className="lk2" to={`${back}/intel/new`}><Icon name="add" />Add intel</Link></Section><IntelList pages={intel} base={back} /></> : null}
        </EditForm>
    </Body>;
}

function ReadWarno({ place, dto, next }: { place: Required<Place>; dto: MissionDto; next?: MissionDto }) {
    const state = missionStatus(dto, next);
    return <Body>
        <Pickers place={place} />
        <div className="pn trd full">
            <div className="ch"><b className="h2x">{`${dto.mission.title} WARNO`}</b>
                <Pill status={state.status} tone={state.tone} /><span className="f" />
                <LinkButton kind="b2" icon="arrow_back" label="Mission" to={missionPath(place.campaignId, place.operationId, place.missionId)} /></div>
            <Facts items={missionFacts(dto)} />
            {dto.mission.warno ? <RichView value={dto.mission.warno} className="wd" label="WARNO" /> : <StateCard icon="description" title="No WARNO yet" detail="Command has not written the WARNO yet" />}
        </div>
    </Body>;
}

export function NewMissionPage() {
    const { campaignId = '', operationId = '' } = useParams();
    const can = useCan();
    if (!can.command) return <OpsLayout tab="Campaigns" variant="c4"><Body><Pickers place={{ campaignId, operationId }} /><StateCard icon="lock" title="Command only" detail="Only Command can create missions" /></Body></OpsLayout>;
    return <OpsLayout tab="Campaigns" variant="c4"><MissionForm place={{ campaignId, operationId }} /></OpsLayout>;
}

export function EditMissionPage({ warno = false }: { warno?: boolean }) {
    const { campaignId = '', operationId = '', missionId = '' } = useParams();
    const can = useCan();
    const mission = useMission(campaignId, operationId, missionId);
    const missions = useMissions(campaignId, operationId);
    const status = queryState([mission], 'Mission failed to load',
        { title: 'Mission not found', detail: 'The mission may have been deleted, or the link is wrong',
        back: { label: 'Back to the operation', to: operationPath(campaignId, operationId) } }, 'form');
    if (status || !mission.data) return <OpsLayout tab="Campaigns" variant="c4" status={status} />;
    if (!can.command) {
        if (warno) return <OpsLayout tab="Campaigns" variant="c5"><ReadWarno place={{ campaignId, operationId, missionId }} dto={mission.data} next={nextMission(missions.data ?? [])} /></OpsLayout>;
        return <OpsLayout tab="Campaigns" variant="c4"><Body><Pickers place={{ campaignId, operationId, missionId }} /><StateCard icon="lock" title="Command only" detail="Only Command can edit missions" /></Body></OpsLayout>;
    }
    return <OpsLayout tab="Campaigns" variant="c4"><MissionForm place={{ campaignId, operationId }} mission={mission.data.mission} key={mission.data.mission.id} /></OpsLayout>;
}

export const WarnoPage = () => <EditMissionPage warno />;
