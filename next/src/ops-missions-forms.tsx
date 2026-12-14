import type { CSSProperties, FormEvent, ReactNode } from 'react';
import { PhoneHead, PhonePickers } from './ops-missions-phone';
import { CampaignBody, Icon, Pager, PickerBar, Section } from './ops-missions-bits';
import { IntelList, OperationTile } from './ops-missions-campaigns';
import { CheckField, EditForm, missionFileOptions, SelectField, serverOptions, statusOptions, TextField, useFormValues, warnoDelta, type FormValues } from './ops-missions-form-bits';
import type { Campaign, Operation } from './ops-missions-fixture';
import type { IntelPage } from './ops-missions-intel';
import type { MissionPage } from './ops-missions-mission';
import { MissionTile, operationCrumbs } from './ops-missions-operation';
import { caretDelta, intelBlankDelta, plainRichText, RichTextEditor, type RichText } from './ui/rich-text-editor';

type Submit = { onSubmit?: (values: FormValues) => void; dialog?: ReactNode };

const fullRow: CSSProperties = { gridColumn: '1/-1' };

function Editor({ title, label, value, placeholder, prose, onChange }: { title: string; label: string; value?: RichText; placeholder?: string; prose?: boolean; onChange: (value: RichText) => void }) {
    return <><Section title={title} /><RichTextEditor label={label} value={value} placeholder={placeholder} prose={prose} onChange={onChange} /></>;
}

const campaignCrumbs = (name: string, empty = false) => [{ label: 'Campaign', value: name, href: 'Ops-02-Campaign.dc.html', empty }];

export function CampaignForm({ campaign, onSubmit, dialog }: { campaign?: Campaign } & Submit) {
    const { values, text, set } = useFormValues({ name: campaign?.name ?? '', status: campaign ? campaign.status : 'Upcoming', start: campaign ? 'Sat 26 Sep 2026' : '', brief: campaign ? plainRichText(campaign.brief) : '' });
    const fields = <div className="ef g3c"><TextField label="Name" value={text('name')} onChange={set('name')} /><SelectField label="Status" options={statusOptions} value={text('status')} onChange={set('status')} /><TextField label="Start date" value={text('start')} onChange={set('start')} /></div>;
    const editor = <Editor title="Brief" label="Brief" value={campaign ? values.brief as RichText : undefined} placeholder="Write the brief, or add it later" onChange={set('brief')} />;
    return (
        <CampaignBody flat dialog={dialog}>
            <PickerBar crumbs={campaign ? [...campaignCrumbs(campaign.name), { label: 'Operation', value: 'All operations', href: 'Ops-41-Operation-menu.dc.html', empty: true }] : campaignCrumbs('New campaign')} />
            {campaign
                ? <EditForm title="Editing campaign" cancelHref="Ops-01-Campaigns.dc.html" submit="Save" values={values} onSubmit={onSubmit} extra={<a className="b2 del" href="Ops-03-Campaign-delete.dc.html"><Icon name="delete_outline" />Delete campaign</a>}>
                    {fields}{editor}
                    <Section title="Operations"><Pager range={campaign.range} /></Section>
                    <div className="galw"><div className="gal">{campaign.operations.map(operation => <OperationTile operation={operation} key={operation.name} />)}</div></div>
                    <Section title="Campaign intel"><span className="f" /><a className="lk2" href="Ops-10-New-intel.dc.html"><Icon name="add" />Add intel</a></Section>
                    <IntelList items={campaign.intel} />
                </EditForm>
                : <EditForm title="New campaign" cancelHref="Ops-02-Campaign.dc.html" submit="Create" off={!text('name') || !text('start')} values={values} onSubmit={onSubmit}>
                    {fields}{editor}<div className="muted">Add operations after you create the campaign</div>
                </EditForm>}
        </CampaignBody>
    );
}

export function OperationForm({ operation, onSubmit, dialog }: { operation?: Operation } & Submit) {
    const { values, text, set } = useFormValues({ title: operation?.name ?? '', status: operation ? operation.status : 'Upcoming', brief: operation ? plainRichText(operation.brief) : '' });
    const fields = <div className="ef g2"><TextField label="Title" value={text('title')} onChange={set('title')} /><SelectField label="Status" options={statusOptions} value={text('status')} onChange={set('status')} /></div>;
    const editor = <Editor title="Brief" label="Brief" value={operation ? values.brief as RichText : undefined} placeholder="Write the brief, or add it later" onChange={set('brief')} />;
    const crumbs = operation ? operationCrumbs(operation.name) : [...campaignCrumbs('Kestrel Ridge'), { label: 'Operation', value: 'New operation', href: 'Ops-41-Operation-menu.dc.html', empty: true }];
    return (
        <CampaignBody flat dialog={dialog}>
            <PickerBar crumbs={crumbs} />
            {operation
                ? <EditForm title="Editing operation" cancelHref="Ops-05-Operation.dc.html" submit="Save" values={values} onSubmit={onSubmit} extra={<a className="b2 del" href="Ops-43-Operation-delete.dc.html"><Icon name="delete_outline" />Delete operation</a>}>
                    {fields}{editor}
                    <Section title="Missions"><Pager range={operation.range} /></Section>
                    <div className="galw"><div className="gal">{operation.missions.map(mission => <MissionTile mission={mission} key={mission.name} />)}</div></div>
                    <Section title="Operation intel"><span className="f" /><a className="lk2" href="Ops-10-New-intel.dc.html"><Icon name="add" />Add intel</a></Section>
                    <IntelList items={operation.intel} />
                </EditForm>
                : <EditForm title="New operation" cancelHref="Ops-01-Campaigns.dc.html" submit="Create" off={!text('title')} values={values} onSubmit={onSubmit}>
                    {fields}{editor}<div className="muted">Add missions after you create the operation</div>
                </EditForm>}
        </CampaignBody>
    );
}

export function MissionForm({ mission, date = '', cancelHref, onSubmit }: { mission?: MissionPage; date?: string; cancelHref: string } & Submit) {
    const warno = mission?.warno?.length ? warnoDelta(mission.warno) : mission ? caretDelta() : undefined;
    const { values, text, set } = useFormValues({ title: mission?.name ?? '', server: mission?.server ?? 'Main', file: mission?.file ?? '', date, time: '19:00', auto: !!mission?.file, warno: warno ?? '' });
    return (
        <CampaignBody flat>
            <PickerBar crumbs={operationCrumbs('Iron Wake', mission?.name ?? 'New mission').map(crumb => crumb.label === 'Mission' && !mission ? { ...crumb, empty: true } : crumb)} />
            <EditForm wide title={mission ? 'Editing mission' : 'New mission'} cancelHref={cancelHref} submit={mission ? 'Save' : 'Create'} off={!text('title') || !text('date')} values={values} onSubmit={onSubmit}>
                <div className="ef g2"><TextField label="Title" value={text('title')} onChange={set('title')} /><SelectField label="Server" options={serverOptions} value={text('server')} onChange={set('server')} /></div>
                <div className="ef g3"><SelectField label="Mission file" options={missionFileOptions} value={text('file')} placeholder="Choose a mission file" onChange={set('file')} /><TextField label="Date" value={text('date')} onChange={set('date')} /><TextField label="Time" value={text('time')} onChange={set('time')} /></div>
                <CheckField label="Launch by itself at the scheduled time" checked={values.auto === true} onChange={set('auto')} />
                <Editor title="WARNO" label="WARNO" value={warno} prose={Boolean(mission?.warno?.length)} placeholder={mission ? undefined : 'Write the WARNO, or add it later'} onChange={set('warno')} />
                {mission?.warno?.length ? <><Section title="Intel"><span className="f" /><a className="lk2" href="Ops-10-New-intel.dc.html"><Icon name="add" />Add intel</a></Section><IntelList items={mission.intel} /></> : null}
            </EditForm>
        </CampaignBody>
    );
}

export function IntelForm({ intel, mission, onSubmit }: { intel?: IntelPage; mission: string } & Submit) {
    const page = intel ? warnoDelta(intel.body) : intelBlankDelta(mission);
    const { values, text, set } = useFormValues({ title: intel?.title ?? '', page });
    return (
        <CampaignBody flat>
            <PickerBar crumbs={operationCrumbs('Iron Wake', mission)} />
            <EditForm wide title={intel ? 'Editing intel page' : 'New intel page'} cancelHref={intel ? 'Ops-26-Intel.dc.html' : 'Ops-08-Mission.dc.html'} submit={intel ? 'Save' : 'Create'} values={values} onSubmit={onSubmit}>
                <div className="ef g2"><TextField label="Title" value={text('title')} placeholder="Title" style={fullRow} ink="#6f6858" onChange={set('title')} /></div>
                <Editor title="Page" label="Page" prose value={page} onChange={set('page')} />
            </EditForm>
        </CampaignBody>
    );
}

export function PhoneMissionForm({ mission, date, onSubmit }: { mission: MissionPage; date: string } & Submit) {
    const { values, text, set } = useFormValues({ title: mission.name, server: mission.server, file: mission.file ?? '', date, time: '19:00', auto: true, warno: warnoDelta(mission.warno ?? []) });
    const send = (event: FormEvent) => { event.preventDefault(); onSubmit?.(values); };
    return (
        <div className="qo">
            <PhonePickers picks={[{ label: 'Campaign', value: 'Kestrel Ridge' }, { label: 'Operation', value: 'Iron Wake', href: 'Mobile-18-Phone-Operation.dc.html' }, { label: 'Mission', value: mission.name, full: true }]} />
            <form className="qp" aria-label="Editing mission" onSubmit={send}>
                <div className="qbar"><span className="k2">Editing mission</span><a className="b2 sm" href="Mobile-86-Phone-Mission.dc.html">Cancel</a><button type="submit" className="b1 sm"><Icon name="check" />Save</button></div>
                <div className="qe">
                    <TextField label="Title" host="inp2" value={text('title')} onChange={set('title')} />
                    <SelectField label="Server" host="inp2" options={serverOptions} value={text('server')} onChange={set('server')} />
                    <SelectField label="Mission file" host="inp2" options={missionFileOptions} value={text('file')} placeholder="Choose a mission file" onChange={set('file')} />
                    <div className="two"><TextField label="Date" host="inp2" value={text('date')} onChange={set('date')} /><TextField label="Time" host="inp2" value={text('time')} onChange={set('time')} /></div>
                    <CheckField label="Launch by itself at the scheduled time" checked={values.auto === true} onChange={set('auto')} />
                </div>
                <div className="qg"><PhoneHead title="WARNO" /><RichTextEditor label="WARNO" value={values.warno as RichText} prose onChange={set('warno')} /></div>
            </form>
        </div>
    );
}
