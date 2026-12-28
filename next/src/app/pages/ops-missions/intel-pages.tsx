import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmOverlay, Facts, Icon } from '../../../ops-missions-bits';
import type { RichText } from '../../../ui/rich-text-editor';
import { errorText, intelOwner, placePath, useCampaign, useCan, useIntel, useMission, useOperation, useSend, type IntelPage, type Place } from './data';
import { Brief, EditForm, Field } from './form-parts';
import { OpsLayout } from './ops-layout';
import { Body, LinkButton, StateCard } from './parts';
import { Pickers } from './pickers';
import { RichView, parseRichText, storeRichText } from './rich-view';
import { queryState } from './states';

function usePlace(): Place {
    const { campaignId = '', operationId, missionId } = useParams();
    return { campaignId, operationId, missionId };
}

function useOwnerName(place: Place): string {
    const campaign = useCampaign(place.campaignId).data;
    const operation = useOperation(place.campaignId, place.operationId).data;
    const mission = useMission(place.campaignId, place.operationId, place.missionId).data;
    if (place.missionId) return mission?.mission.title ?? 'the mission';
    if (place.operationId) return operation?.title ?? 'the operation';
    return campaign?.name ?? 'the campaign';
}

function IntelView({ place, page }: { place: Place; page: IntelPage }) {
    const can = useCan();
    const navigate = useNavigate();
    const owner = useOwnerName(place);
    const { send, pending } = useSend();
    const [deleting, setDeleting] = useState(false);
    const [failed, setFailed] = useState('');
    const back = placePath(place);
    const confirmDelete = () => send('DELETE', `/intelpages/${page.id}`).then(() => navigate(back), error => { setDeleting(false); setFailed(errorText(error, 'Delete failed')); });
    const dialog = deleting ? <div className="dialogs app-dialogs">
        <ConfirmOverlay title={pending ? 'Deleting' : `Delete the intel page ${page.title}?`} detail="This cannot be undone"
        action="Delete intel page" onCancel={() => setDeleting(false)} onConfirm={pending ? undefined : confirmDelete} /></div> : null;
    return <OpsLayout tab="Campaigns" variant="c6" after={dialog}>
        <Body>
            <Pickers place={place} />
            <div className="pn trd full">
                <div className="ch detail-heading intel-heading">
                    <div className="detail-title"><b className="h2x">{page.title}</b></div>
                    <div className="detail-actions">
                        <Link className="b3 intel-back" to={back} aria-label={`Back to ${owner}`}><Icon name="arrow_back" /><span>Back</span></Link>
                        {can.command ? <><LinkButton kind="b2" icon="edit" label="Edit" to={`${back}/intel/${page.id}/edit`} />
                            <button type="button" className="b3 icb lg" aria-label="Delete intel page" onClick={() => setDeleting(true)} data-tip="Delete"><Icon name="delete_outline" className="dlx" /></button></> : null}
                    </div>
                </div>
                {failed ? <div data-feedback-secret className="err" role="alert">{failed}</div> : null}
                <Facts items={[['menu_book', `Intel for ${owner}`]]} />
                {page.body ? <RichView value={page.body} className="wd" label={page.title} /> : <div className="prose emp">This page is empty</div>}
            </div>
        </Body>
    </OpsLayout>;
}

function IntelForm({ place, page }: { place: Place; page?: IntelPage }) {
    const navigate = useNavigate();
    const owner = useOwnerName(place);
    const { send, pending } = useSend();
    const [title, setTitle] = useState(page?.title ?? '');
    const [body, setBody] = useState<RichText | undefined>(page?.body ? parseRichText(page.body) : undefined);
    const [failed, setFailed] = useState('');
    const back = page ? `${placePath(place)}/intel/${page.id}` : placePath(place);
    const submit = () => {
        setFailed('');
        const saved: IntelPage = { ...(page ?? { id: '' }), ...intelOwner(place), title: title.trim(), body: storeRichText(body) };
        send(page ? 'PUT' : 'POST', '/intelpages', saved).then(() => navigate(back), error => setFailed(errorText(error, 'Save failed')));
    };
    return <OpsLayout tab="Campaigns" variant="c4">
        <Body flat>
            <Pickers place={place} />
            <EditForm wide title={page ? 'Editing intel page' : 'New intel page'} cancel={back} submit={page ? 'Save' : 'Create'} off={!title.trim()} pending={pending} onSubmit={submit}>
                {failed ? <div data-feedback-secret className="err" role="alert">{failed}</div> : null}
                <div className="ef g2"><Field label="Title" value={title} placeholder="Title" onChange={setTitle} /></div>
                <Brief title="Page" label="Page" prose value={body} placeholder={`Write the intel for ${owner}`} onChange={setBody} />
            </EditForm>
        </Body>
    </OpsLayout>;
}

function useIntelPage(place: Place) {
    const { intelId = '' } = useParams();
    const pages = useIntel(place);
    const status = queryState([pages], 'Intel failed to load');
    const page = pages.data?.find(item => item.id === intelId);
    return { status, page, loaded: !!pages.data };
}

function Missing({ place }: { place: Place }) {
    return <OpsLayout tab="Campaigns" variant="c4"><Body><Pickers place={place} />
        <StateCard icon="search_off" title="Intel page not found" detail="The page may have been deleted, or the link is wrong"
        action={<LinkButton kind="b2" icon="arrow_back" label="Back" to={placePath(place)} />} /></Body></OpsLayout>;
}

function CommandOnly({ place }: { place: Place }) {
    return <OpsLayout tab="Campaigns" variant="c4"><Body><Pickers place={place} />
        <StateCard icon="lock" title="Command only" detail="Only Command can write intel pages"
        action={<LinkButton kind="b2" icon="arrow_back" label="Back" to={placePath(place)} />} /></Body></OpsLayout>;
}

export function IntelViewPage() {
    const place = usePlace();
    const { status, page, loaded } = useIntelPage(place);
    if (status || !loaded) return <OpsLayout tab="Campaigns" variant="c6" status={status} />;
    return page ? <IntelView place={place} page={page} key={page.id} /> : <Missing place={place} />;
}

export function IntelEditPage() {
    const place = usePlace();
    const can = useCan();
    const { status, page, loaded } = useIntelPage(place);
    if (!can.command) return <CommandOnly place={place} />;
    if (status || !loaded) return <OpsLayout tab="Campaigns" variant="c4" status={status} />;
    return page ? <IntelForm place={place} page={page} key={page.id} /> : <Missing place={place} />;
}

export function IntelNewPage() {
    const place = usePlace();
    const can = useCan();
    return can.command ? <IntelForm place={place} /> : <CommandOnly place={place} />;
}
