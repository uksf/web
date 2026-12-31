import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon, Section } from '../../../ops-missions-bits';
import { SelectField } from '../../../ops-missions-form-bits';
import type { RichText } from '../../../ui/rich-text-editor';
import { CampaignStatus, OperationStatus, campaignPath, countFailure, counted, errorText, recount, operationPath, useCampaign, useCan, useIntel, useMissions, useOperation, useSend, type Operation } from './data';
import { nextMission, plural } from './format';
import { Brief, EditForm, Field } from './form-parts';
import { MissionTile } from './operation-page';
import { OpsLayout } from './ops-layout';
import { Body, ConfirmDelete, Gallery, IntelList, LinkButton, StateCard } from './parts';
import { Pickers } from './pickers';
import { parseRichText, storeRichText } from './rich-view';
import { queryState } from './states';

const statusOptions = [['Upcoming', OperationStatus.Upcoming], ['Current', OperationStatus.Current], ['Past', OperationStatus.Past]].map(([label, value]) => ({ label: String(label), value: String(value) }));

function OperationForm({ campaignId, operation }: { campaignId: string; operation?: Operation }) {
    const navigate = useNavigate();
    const { send, pending, removing } = useSend();
    const [title, setTitle] = useState(operation?.title ?? '');
    const [status, setStatus] = useState(String(operation?.status ?? OperationStatus.Upcoming));
    const [brief, setBrief] = useState<RichText | undefined>(operation?.brief ? parseRichText(operation.brief) : undefined);
    const [failed, setFailed] = useState('');
    const [deleting, setDeleting] = useState(false);
    const missionQuery = useMissions(campaignId, operation?.id ?? '');
    const intelQuery = useIntel({ campaignId, operationId: operation?.id ?? '' });
    const missions = missionQuery.data ?? [];
    const intel = intelQuery.data ?? [];
    const back = operation ? operationPath(campaignId, operation.id) : campaignPath(campaignId);
    const submit = () => {
        setFailed('');
        const body: Operation = { ...(operation ?? { id: '' }), campaignId, title: title.trim(), status: Number(status), brief: storeRichText(brief) };
        const request = operation ? send('PUT', `/campaigns/${campaignId}/operations/${operation.id}`, body) : send('POST', `/campaigns/${campaignId}/operations`, body);
        request.then(() => navigate(back), error => setFailed(errorText(error, 'Save failed')));
    };
    const confirmDelete = () => {
        if (!operation) return;
        send('DELETE', `/campaigns/${campaignId}/operations/${operation.id}`).then(() => navigate(campaignPath(campaignId)), error => { setDeleting(false); setFailed(errorText(error, 'Delete failed')); });
    };
    const ordered = [...missions].sort((a, b) => Date.parse(b.mission.scheduledTime) - Date.parse(a.mission.scheduledTime));
    const next = nextMission(missions);
    const counts = [missionQuery, intelQuery];
    const cascade = counted(counts)
        ? `This deletes ${plural(missions.length, 'mission')} with their WARNOs, and ${plural(intel.length, 'intel page')}, plus all mission intel pages`
        : countFailure(counts, 'Missions and intel could not be counted', 'all mission WARNOs and descendant intel pages');
    const dialog = deleting && operation ? <ConfirmDelete title={`Delete ${operation.title}?`} summary={cascade}
        names={ordered.map(dto => dto.mission.title)} action="Delete operation" pending={pending} spin={removing}
        onCancel={() => setDeleting(false)} onConfirm={confirmDelete} /> : undefined;
    return <Body flat dialog={dialog}>
        <Pickers place={{ campaignId, operationId: operation?.id }} operationLabel={operation ? undefined : 'New operation'} />
        <EditForm title={operation ? 'Editing operation' : 'New operation'} cancel={back} submit={operation ? 'Save' : 'Create'}
            off={!title.trim()} pending={pending} spin={pending && !removing} onSubmit={submit}
            extra={operation ? <button type="button" className="b2 del" onClick={() => { recount(counts); setDeleting(true); }}>
            <Icon name="delete_outline" />Delete operation</button> : undefined}>
            {failed ? <div data-feedback-secret className="err" role="alert">{failed}</div> : null}
            <div className="ef g2"><Field label="Title" value={title} onChange={setTitle} /><SelectField label="Status" options={statusOptions} value={status} onChange={setStatus} /></div>
            <Brief title="Brief" label="Brief" value={brief} placeholder="Write the brief, or add it later" onChange={setBrief} />
            {operation ? <>
                <Gallery title="Missions" items={ordered}
                    render={dto => <MissionTile campaignId={campaignId} dto={dto} next={next} key={dto.mission.id} />}
                    empty={<div className="pn mc emp eic"><Icon name="description" />No missions yet</div>} />
                <Section title="Operation intel"><span className="f" /><Link className="lk2" to={`${back}/intel/new`}><Icon name="add" />Add intel</Link></Section>
                <IntelList pages={intel} base={back} />
            </> : <div className="muted">Add missions after you create the operation</div>}
        </EditForm>
    </Body>;
}

function Blocked({ campaignId, operationId, title, detail }: { campaignId: string; operationId?: string; title: string; detail: string }) {
    return <Body><Pickers place={{ campaignId, operationId }} /><StateCard icon="lock" title={title} detail={detail} action={<LinkButton kind="b2" icon="arrow_back" label="Back to the campaign" to={campaignPath(campaignId)} />} /></Body>;
}

const CAMPAIGN_MISSING = { title: 'Campaign not found', detail: 'The campaign may have been deleted, or the link is wrong', back: { label: 'All campaigns', to: '/operations/campaigns' } };

export function NewOperationPage() {
    const { campaignId = '' } = useParams();
    const can = useCan();
    const campaign = useCampaign(campaignId);
    const status = queryState([campaign], 'Campaign failed to load', CAMPAIGN_MISSING, 'form');
    if (status || !campaign.data) return <OpsLayout tab="Campaigns" variant="c4" status={status} />;
    if (!can.command) return <OpsLayout tab="Campaigns" variant="c4"><Blocked campaignId={campaignId} title="Command only" detail="Only Command can create operations" /></OpsLayout>;
    if (campaign.data.status === CampaignStatus.Past) return <OpsLayout tab="Campaigns" variant="c4"><Blocked campaignId={campaignId} title="This campaign is over" detail="You cannot add operations to a past campaign" /></OpsLayout>;
    return <OpsLayout tab="Campaigns" variant="c4"><OperationForm campaignId={campaignId} /></OpsLayout>;
}

export function EditOperationPage() {
    const { campaignId = '', operationId = '' } = useParams();
    const can = useCan();
    const operation = useOperation(campaignId, operationId);
    const status = queryState([operation], 'Operation failed to load',
        { title: 'Operation not found', detail: 'The operation may have been deleted, or the link is wrong',
        back: { label: 'Back to the campaign', to: campaignPath(campaignId) } }, 'form');
    if (status || !operation.data) return <OpsLayout tab="Campaigns" variant="c2" status={status} />;
    if (!can.command) return <OpsLayout tab="Campaigns" variant="c2"><Blocked campaignId={campaignId} operationId={operationId} title="Command only" detail="Only Command can edit operations" /></OpsLayout>;
    return <OpsLayout tab="Campaigns" variant="c2"><OperationForm campaignId={campaignId} operation={operation.data} key={operation.data.id} /></OpsLayout>;
}
