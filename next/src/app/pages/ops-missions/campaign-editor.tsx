import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon, Section } from '../../../ops-missions-bits';
import { SelectField } from '../../../ops-missions-form-bits';
import { CampaignStatus, campaignPath, campaignsPath, countFailure, counted, errorText, recount, useCampaign, useCampaignMissions, useCan, useIntel, useOperations, useSend, type Campaign } from './data';
import { plural } from './format';
import { OperationTile } from './campaign-page';
import { Brief, EditForm, Field, fromDateInput, toDateInput } from './form-parts';
import { OpsLayout } from './ops-layout';
import { Body, ConfirmDelete, Gallery, IntelList, LinkButton, StateCard } from './parts';
import { AllCampaignsBar, Pickers } from './pickers';
import { parseRichText, storeRichText } from './rich-view';
import { queryState } from './states';
import type { RichText } from '../../../ui/rich-text-editor';

const statusOptions = [['Upcoming', CampaignStatus.Upcoming], ['Current', CampaignStatus.Current], ['Past', CampaignStatus.Past]].map(([label, value]) => ({ label: String(label), value: String(value) }));

function CampaignForm({ campaign }: { campaign?: Campaign }) {
    const navigate = useNavigate();
    const { send, pending, removing } = useSend();
    const [name, setName] = useState(campaign?.name ?? '');
    const [status, setStatus] = useState(String(campaign?.status ?? CampaignStatus.Upcoming));
    const [start, setStart] = useState(toDateInput(campaign?.start));
    const [summary, setSummary] = useState<RichText | undefined>(campaign?.summary ? parseRichText(campaign.summary) : undefined);
    const [failed, setFailed] = useState('');
    const [deleting, setDeleting] = useState(false);
    const operationQuery = useOperations(campaign?.id ?? '');
    const missionQuery = useCampaignMissions(campaign?.id ?? '');
    const operations = operationQuery.data ?? [];
    const missions = missionQuery.data ?? [];
    const intel = useIntel({ campaignId: campaign?.id ?? '' }).data ?? [];
    const back = campaign ? campaignPath(campaign.id) : campaignsPath;
    const submit = () => {
        setFailed('');
        const body: Campaign = { ...(campaign ?? { id: '', end: null }), name: name.trim(), status: Number(status), start: fromDateInput(start) ?? null, summary: storeRichText(summary) };
        send(campaign ? 'PUT' : 'POST', '/campaigns', body).then(() => navigate(back), error => setFailed(errorText(error, 'Save failed')));
    };
    const confirmDelete = () => {
        if (!campaign) return;
        send('DELETE', `/campaigns/${campaign.id}`).then(() => navigate(campaignsPath), error => { setDeleting(false); setFailed(errorText(error, 'Delete failed')); });
    };
    const fields = <div className="ef g3c">
        <Field label="Name" value={name} onChange={setName} />
        <SelectField label="Status" options={statusOptions} value={status} onChange={setStatus} />
        <Field label="Start date" type="date" placeholder="Optional" value={start} onChange={setStart} />
    </div>;
    const editor = <Brief title="Brief" label="Brief" value={summary} placeholder="Write the brief, or add it later" onChange={setSummary} />;
    const counts = [operationQuery, missionQuery];
    const cascade = counted(counts)
        ? `This deletes ${plural(operations.length, 'operation')}, their ${plural(missions.length, 'mission')} with WARNOs, and all descendant intel pages`
        : `${countFailure(counts, 'Operations and missions could not be counted.')} This also deletes their WARNOs and all descendant intel pages.`;
    const dialog = deleting && campaign ? <ConfirmDelete title={`Delete ${campaign.name}?`} summary={cascade}
        names={operations.map(operation => operation.title)} action="Delete campaign" pending={pending} spin={removing}
        onCancel={() => setDeleting(false)} onConfirm={confirmDelete} /> : undefined;
    return <Body flat dialog={dialog}>
        {campaign ? <Pickers place={{ campaignId: campaign.id }} /> : <AllCampaignsBar />}
        <EditForm title={campaign ? 'Editing campaign' : 'New campaign'} cancel={back} submit={campaign ? 'Save' : 'Create'}
            off={!name.trim()} pending={pending} spin={pending && !removing} onSubmit={submit}
            extra={campaign && campaign.status !== CampaignStatus.Past ? <button type="button" className="b2 del" onClick={() => { recount(counts); setDeleting(true); }}>
            <Icon name="delete_outline" />Delete campaign</button> : undefined}>
            {failed ? <div data-feedback-secret className="err" role="alert">{failed}</div> : null}
            {campaign?.status === CampaignStatus.Past ? <div className="muted">Past campaigns cannot be deleted</div> : null}
            {fields}{editor}
            {campaign ? <>
                <Gallery title="Operations" items={[...operations].reverse()}
                    render={operation => <OperationTile campaignId={campaign.id} operation={operation} missions={missions} key={operation.id} />}
                    empty={<div className="pn oc emp eic"><Icon name="flag" />No operations yet</div>} />
                <Section title="Campaign intel"><span className="f" /><Link className="lk2" to={`${campaignPath(campaign.id)}/intel/new`}><Icon name="add" />Add intel</Link></Section>
                <IntelList pages={intel} base={campaignPath(campaign.id)} />
            </> : <div className="muted">Add operations after you create the campaign</div>}
        </EditForm>
    </Body>;
}

function NoAccess() {
    return <StateCard icon="lock" title="Command only" detail="Only Command can create or edit campaigns" action={<LinkButton kind="b2" icon="arrow_back" label="All campaigns" to={campaignsPath} />} />;
}

export function NewCampaignPage() {
    const can = useCan();
    return <OpsLayout tab="Campaigns" variant="c4">{can.command ? <CampaignForm /> : <Body><AllCampaignsBar /><NoAccess /></Body>}</OpsLayout>;
}

export function EditCampaignPage() {
    const { campaignId = '' } = useParams();
    const can = useCan();
    const campaign = useCampaign(campaignId);
    const status = queryState([campaign], 'Campaign failed to load', { title: 'Campaign not found', detail: 'The campaign may have been deleted, or the link is wrong', back: { label: 'All campaigns', to: campaignsPath } });
    if (status || !campaign.data) return <OpsLayout tab="Campaigns" variant="c4" status={status} />;
    return <OpsLayout tab="Campaigns" variant="c1">{can.command ? <CampaignForm campaign={campaign.data} key={campaign.data.id} /> : <Body><Pickers place={{ campaignId }} /><NoAccess /></Body>}</OpsLayout>;
}
